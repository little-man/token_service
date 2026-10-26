package common

import (
	"context"
	"testing"
	"time"

	"github.com/alicebob/miniredis/v2"
	"github.com/go-redis/redis/v8"
)

type verificationTestBackend struct {
	name   string
	mr     *miniredis.Miniredis
	client *redis.Client
}

func resetVerificationMap() {
	verificationMutex.Lock()
	defer verificationMutex.Unlock()
	verificationMap = make(map[string]verificationValue)
}

func (b verificationTestBackend) expireCode(t *testing.T) {
	t.Helper()
	ttl := time.Duration(VerificationValidMinutes) * time.Minute
	if b.mr != nil {
		b.mr.FastForward(ttl + time.Second)
		return
	}
	verificationMutex.Lock()
	defer verificationMutex.Unlock()
	for key, value := range verificationMap {
		value.time = time.Now().Add(-ttl - time.Second)
		verificationMap[key] = value
	}
}

func (b verificationTestBackend) contains(t *testing.T, purpose, email string) bool {
	t.Helper()
	full := VerificationCodeKey(purpose, email)
	if b.client != nil {
		n, err := b.client.Exists(context.Background(), full).Result()
		if err != nil {
			t.Fatalf("exists %s: %v", full, err)
		}
		return n > 0
	}
	verificationMutex.Lock()
	defer verificationMutex.Unlock()
	_, ok := verificationMap[full]
	return ok
}

func forEachVerificationBackend(t *testing.T, fn func(t *testing.T, backend verificationTestBackend)) {
	t.Helper()

	t.Run("memory", func(t *testing.T) {
		prevEnabled, prevRDB := RedisEnabled, RDB
		RedisEnabled, RDB = false, nil
		t.Cleanup(func() {
			RedisEnabled, RDB = prevEnabled, prevRDB
			resetVerificationMap()
		})
		resetVerificationMap()
		fn(t, verificationTestBackend{name: "memory"})
	})

	t.Run("redis", func(t *testing.T) {
		mr := miniredis.RunT(t)
		client := redis.NewClient(&redis.Options{Addr: mr.Addr()})
		prevEnabled, prevRDB := RedisEnabled, RDB
		RedisEnabled, RDB = true, client
		t.Cleanup(func() {
			RedisEnabled, RDB = prevEnabled, prevRDB
			_ = client.Close()
		})
		fn(t, verificationTestBackend{name: "redis", mr: mr, client: client})
	})
}

func TestVerificationCodeIsConsumedOnSuccess(t *testing.T) {
	forEachVerificationBackend(t, func(t *testing.T, backend verificationTestBackend) {
		if err := RegisterVerificationCodeWithKey("a@example.com", "123456", EmailVerificationPurpose); err != nil {
			t.Fatalf("register: %v", err)
		}

		ok, err := VerifyAndConsumeCodeWithKey("a@example.com", "123456", EmailVerificationPurpose)
		if err != nil || !ok {
			t.Fatalf("first verify: ok=%v err=%v", ok, err)
		}
		if backend.contains(t, EmailVerificationPurpose, "a@example.com") {
			t.Fatal("code must be deleted from store after successful verification")
		}

		ok, err = VerifyAndConsumeCodeWithKey("a@example.com", "123456", EmailVerificationPurpose)
		if err != nil {
			t.Fatalf("second verify: %v", err)
		}
		if ok {
			t.Fatal("verification code must not be reusable after success")
		}
	})
}

func TestVerificationCodeSurvivesWrongAttempt(t *testing.T) {
	forEachVerificationBackend(t, func(t *testing.T, backend verificationTestBackend) {
		if err := RegisterVerificationCodeWithKey("b@example.com", "123456", EmailVerificationPurpose); err != nil {
			t.Fatalf("register: %v", err)
		}

		ok, err := VerifyAndConsumeCodeWithKey("b@example.com", "000000", EmailVerificationPurpose)
		if err != nil {
			t.Fatalf("wrong code verify: %v", err)
		}
		if ok {
			t.Fatal("wrong code must not pass")
		}
		if !backend.contains(t, EmailVerificationPurpose, "b@example.com") {
			t.Fatal("wrong attempt must not consume the code")
		}

		ok, err = VerifyAndConsumeCodeWithKey("b@example.com", "123456", EmailVerificationPurpose)
		if err != nil || !ok {
			t.Fatalf("correct code after wrong attempt: ok=%v err=%v", ok, err)
		}
	})
}

func TestVerificationCodeExpires(t *testing.T) {
	forEachVerificationBackend(t, func(t *testing.T, backend verificationTestBackend) {
		if err := RegisterVerificationCodeWithKey("c@example.com", "123456", EmailVerificationPurpose); err != nil {
			t.Fatalf("register: %v", err)
		}
		backend.expireCode(t)

		ok, err := VerifyAndConsumeCodeWithKey("c@example.com", "123456", EmailVerificationPurpose)
		if err != nil {
			t.Fatalf("expired verify: %v", err)
		}
		if ok {
			t.Fatal("expired code must not pass")
		}
	})
}

func TestVerificationCodePurposeIsolation(t *testing.T) {
	forEachVerificationBackend(t, func(t *testing.T, backend verificationTestBackend) {
		if err := RegisterVerificationCodeWithKey("d@example.com", "123456", EmailVerificationPurpose); err != nil {
			t.Fatalf("register: %v", err)
		}

		ok, err := VerifyAndConsumeCodeWithKey("d@example.com", "123456", PasswordResetEmailCodePurpose)
		if err != nil {
			t.Fatalf("cross-purpose verify: %v", err)
		}
		if ok {
			t.Fatal("code issued for one purpose must not validate another")
		}
	})
}

func TestEmailIsTrimmedOnBothSides(t *testing.T) {
	forEachVerificationBackend(t, func(t *testing.T, backend verificationTestBackend) {
		if err := RegisterVerificationCodeWithKey("  e@example.com  ", "123456", EmailVerificationPurpose); err != nil {
			t.Fatalf("register: %v", err)
		}

		ok, err := VerifyAndConsumeCodeWithKey("e@example.com", "123456", EmailVerificationPurpose)
		if err != nil || !ok {
			t.Fatalf("verify with trimmed email: ok=%v err=%v", ok, err)
		}
	})
}

func TestRedisBackendStoresKeyWithTTL(t *testing.T) {
	mr := miniredis.RunT(t)
	client := redis.NewClient(&redis.Options{Addr: mr.Addr()})
	prevEnabled, prevRDB := RedisEnabled, RDB
	RedisEnabled, RDB = true, client
	t.Cleanup(func() {
		RedisEnabled, RDB = prevEnabled, prevRDB
		_ = client.Close()
	})

	if err := RegisterVerificationCodeWithKey("f@example.com", "123456", EmailVerificationPurpose); err != nil {
		t.Fatalf("register: %v", err)
	}

	full := "email:code:v:f@example.com"
	if got := VerificationCodeKey(EmailVerificationPurpose, "f@example.com"); got != full {
		t.Fatalf("unexpected key: %s", got)
	}
	value, err := client.Get(context.Background(), full).Result()
	if err != nil {
		t.Fatalf("get %s: %v", full, err)
	}
	if value != "123456" {
		t.Fatalf("unexpected stored code: %s", value)
	}

	ttl := mr.TTL(full)
	if ttl <= 0 || ttl > time.Duration(VerificationValidMinutes)*time.Minute {
		t.Fatalf("expected ttl within validity window, got %v", ttl)
	}
}

func TestConcurrentVerifyAllowsSingleConsumer(t *testing.T) {
	forEachVerificationBackend(t, func(t *testing.T, backend verificationTestBackend) {
		if err := RegisterVerificationCodeWithKey("g@example.com", "123456", EmailVerificationPurpose); err != nil {
			t.Fatalf("register: %v", err)
		}

		const workers = 20
		results := make(chan bool, workers)
		start := make(chan struct{})
		for i := 0; i < workers; i++ {
			go func() {
				<-start
				ok, err := VerifyAndConsumeCodeWithKey("g@example.com", "123456", EmailVerificationPurpose)
				if err != nil {
					t.Errorf("verify: %v", err)
				}
				results <- ok
			}()
		}
		close(start)

		passes := 0
		for i := 0; i < workers; i++ {
			if <-results {
				passes++
			}
		}
		if passes != 1 {
			t.Fatalf("expected exactly 1 successful consumption, got %d", passes)
		}
	})
}

func TestEvictKeepsMapBounded(t *testing.T) {
	prevEnabled, prevRDB := RedisEnabled, RDB
	RedisEnabled, RDB = false, nil
	t.Cleanup(func() {
		RedisEnabled, RDB = prevEnabled, prevRDB
		resetVerificationMap()
	})
	resetVerificationMap()

	prevMax := verificationMapMaxSize
	verificationMapMaxSize = 5
	t.Cleanup(func() { verificationMapMaxSize = prevMax })

	for i := 0; i < 20; i++ {
		email := string(rune('a'+i)) + "@example.com"
		if err := RegisterVerificationCodeWithKey(email, "123456", EmailVerificationPurpose); err != nil {
			t.Fatalf("register %d: %v", i, err)
		}
	}

	verificationMutex.Lock()
	size := len(verificationMap)
	verificationMutex.Unlock()
	if size > verificationMapMaxSize {
		t.Fatalf("map size %d exceeds max %d", size, verificationMapMaxSize)
	}
}
