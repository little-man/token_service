package common

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"fmt"
	"math/big"
	"strings"
	"sync"
	"time"

	"github.com/go-redis/redis/v8"
	"github.com/google/uuid"
)

type verificationValue struct {
	code string
	time time.Time
}

const (
	EmailVerificationPurpose      = "v"
	PasswordResetPurpose          = "r"
	PasswordResetEmailCodePurpose = "rec" // 忘记密码：邮箱 6 位数字验证码（与链接重置 token 区分）
)

var (
	verificationMutex        sync.Mutex
	verificationMap          map[string]verificationValue
	verificationMapMaxSize   = 10000
	VerificationValidMinutes = 10
	verificationRedisTimeout = 3 * time.Second
)

var verifyAndConsumeCodeScript = redis.NewScript(`
local v = redis.call('GET', KEYS[1])
if not v then return 0 end
if v ~= ARGV[1] then return -1 end
redis.call('DEL', KEYS[1])
return 1
`)

func GenerateVerificationCode(length int) string {
	code := uuid.New().String()
	code = strings.Replace(code, "-", "", -1)
	if length == 0 {
		return code
	}
	return code[:length]
}

// GenerateNumericVerificationCode 生成指定长度的纯数字验证码（用于短信数字模板）。
func GenerateNumericVerificationCode(length int) string {
	if length <= 0 {
		length = 6
	}
	digits := make([]byte, length)
	for i := 0; i < length; i++ {
		n, err := rand.Int(rand.Reader, big.NewInt(10))
		if err != nil {
			// 极端情况下兜底，保证返回数字字符。
			digits[i] = '0'
			continue
		}
		digits[i] = byte('0' + n.Int64())
	}
	return string(digits)
}

func VerificationCodeKey(purpose, email string) string {
	return "email:code:" + purpose + ":" + strings.TrimSpace(email)
}

func verificationDebug(format string, args ...any) {
	if !DebugEnabled {
		return
	}
	SysLog(fmt.Sprintf("[verif] "+format, args...))
}

var verificationBackendLogged sync.Once

func verificationRedisOn() bool {
	on := RedisEnabled && RDB != nil
	verificationBackendLogged.Do(func() {
		if on {
			verificationDebug("backend=redis")
		} else {
			verificationDebug("backend=memory (fallback; multi-replica deployments will fail randomly)")
		}
	})
	return on
}

func RegisterVerificationCodeWithKey(key string, code string, purpose string) error {
	full := VerificationCodeKey(purpose, key)
	expire := time.Duration(VerificationValidMinutes) * time.Minute

	if verificationRedisOn() {
		ctx, cancel := context.WithTimeout(context.Background(), verificationRedisTimeout)
		defer cancel()
		if err := RDB.Set(ctx, full, code, expire).Err(); err != nil {
			verificationDebug("store purpose=%s email=%s backend=redis error=%v", purpose, MaskEmail(key), err)
			return fmt.Errorf("store verification code: %w", err)
		}
		verificationDebug("store purpose=%s email=%s backend=redis ttl=%v", purpose, MaskEmail(key), expire)
		return nil
	}

	verificationMutex.Lock()
	defer verificationMutex.Unlock()
	verificationMap[full] = verificationValue{
		code: code,
		time: time.Now(),
	}
	evictVerificationPairs()
	verificationDebug("store purpose=%s email=%s backend=memory ttl=%v", purpose, MaskEmail(key), expire)
	return nil
}

func VerifyAndConsumeCodeWithKey(key string, code string, purpose string) (bool, error) {
	full := VerificationCodeKey(purpose, key)
	code = strings.TrimSpace(code)

	if verificationRedisOn() {
		ctx, cancel := context.WithTimeout(context.Background(), verificationRedisTimeout)
		defer cancel()
		res, err := verifyAndConsumeCodeScript.Run(ctx, RDB, []string{full}, code).Int()
		if err != nil {
			verificationDebug("verify purpose=%s email=%s backend=redis error=%v", purpose, MaskEmail(key), err)
			return false, fmt.Errorf("verify verification code: %w", err)
		}
		switch res {
		case 1:
			verificationDebug("verify purpose=%s email=%s backend=redis result=consumed", purpose, MaskEmail(key))
			return true, nil
		case -1:
			verificationDebug("verify purpose=%s email=%s backend=redis result=mismatch", purpose, MaskEmail(key))
			return false, nil
		default:
			verificationDebug("verify purpose=%s email=%s backend=redis result=not_found", purpose, MaskEmail(key))
			return false, nil
		}
	}

	verificationMutex.Lock()
	defer verificationMutex.Unlock()
	value, okay := verificationMap[full]
	if !okay {
		verificationDebug("verify purpose=%s email=%s backend=memory result=not_found", purpose, MaskEmail(key))
		return false, nil
	}
	if time.Since(value.time) >= time.Duration(VerificationValidMinutes)*time.Minute {
		delete(verificationMap, full)
		verificationDebug("verify purpose=%s email=%s backend=memory result=expired", purpose, MaskEmail(key))
		return false, nil
	}
	if subtle.ConstantTimeCompare([]byte(value.code), []byte(code)) != 1 {
		verificationDebug("verify purpose=%s email=%s backend=memory result=mismatch", purpose, MaskEmail(key))
		return false, nil
	}
	delete(verificationMap, full)
	verificationDebug("verify purpose=%s email=%s backend=memory result=consumed", purpose, MaskEmail(key))
	return true, nil
}

func evictVerificationPairs() {
	if len(verificationMap) <= verificationMapMaxSize {
		return
	}
	ttl := time.Duration(VerificationValidMinutes) * time.Minute
	now := time.Now()
	for key, value := range verificationMap {
		if now.Sub(value.time) >= ttl {
			delete(verificationMap, key)
		}
	}
	for len(verificationMap) > verificationMapMaxSize {
		var oldestKey string
		var oldestTime time.Time
		for key, value := range verificationMap {
			if oldestKey == "" || value.time.Before(oldestTime) {
				oldestKey = key
				oldestTime = value.time
			}
		}
		delete(verificationMap, oldestKey)
	}
}

func init() {
	verificationMutex.Lock()
	defer verificationMutex.Unlock()
	verificationMap = make(map[string]verificationValue)
}
