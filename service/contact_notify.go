package service

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/bytedance/gopkg/util/gopool"
)

const contactRequirementsNotifyLimit = 1200

type feishuContactResponse struct {
	Code int    `json:"code"`
	Msg  string `json:"msg"`
}

// ValidateContactWebhookURL 仅允许飞书/Lark 官方自定义机器人地址，避免配置接口被用于 SSRF。
func ValidateContactWebhookURL(raw string) error {
	if strings.TrimSpace(raw) == "" {
		return nil
	}
	parsed, err := url.Parse(strings.TrimSpace(raw))
	if err != nil {
		return fmt.Errorf("Webhook 地址格式不正确")
	}
	if parsed.Scheme != "https" || parsed.User != nil || parsed.RawQuery != "" || parsed.Fragment != "" {
		return fmt.Errorf("Webhook 必须是无查询参数的 HTTPS 地址")
	}
	host := strings.ToLower(parsed.Hostname())
	if host != "open.feishu.cn" && host != "open.larksuite.com" {
		return fmt.Errorf("Webhook 仅支持 open.feishu.cn 或 open.larksuite.com")
	}
	if parsed.Port() != "" || !strings.HasPrefix(parsed.Path, "/open-apis/bot/v2/hook/") {
		return fmt.Errorf("Webhook 路径不符合飞书自定义机器人格式")
	}
	if strings.TrimPrefix(parsed.Path, "/open-apis/bot/v2/hook/") == "" {
		return fmt.Errorf("Webhook 缺少机器人令牌")
	}
	return nil
}

func feishuContactSignature(timestamp int64, secret string) string {
	stringToSign := strconv.FormatInt(timestamp, 10) + "\n" + secret
	mac := hmac.New(sha256.New, []byte(stringToSign))
	_, _ = mac.Write(nil)
	return base64.StdEncoding.EncodeToString(mac.Sum(nil))
}

func truncateContactNotifyText(value string, limit int) string {
	value = strings.TrimSpace(value)
	if utf8.RuneCountInString(value) <= limit {
		return value
	}
	runes := []rune(value)
	return string(runes[:limit]) + "…"
}

func contactPlainTextElement(content string) map[string]interface{} {
	return map[string]interface{}{
		"tag": "div",
		"text": map[string]interface{}{
			"tag":     "plain_text",
			"content": content,
		},
	}
}

func buildContactCard(title string, fields []string) map[string]interface{} {
	elements := make([]map[string]interface{}, 0, len(fields))
	for _, field := range fields {
		elements = append(elements, contactPlainTextElement(field))
	}
	return map[string]interface{}{
		"msg_type": "interactive",
		"card": map[string]interface{}{
			"config": map[string]interface{}{"wide_screen_mode": true},
			"header": map[string]interface{}{
				"template": "blue",
				"title": map[string]interface{}{
					"tag":     "plain_text",
					"content": title,
				},
			},
			"elements": elements,
		},
	}
}

func contactRegionLabel(code string) string {
	labels := map[string]string{
		"mainland-china":         "中国大陆",
		"hong-kong-macao-taiwan": "港澳台",
		"asia-pacific":           "亚太其他地区",
		"europe":                 "欧洲",
		"north-america":          "北美",
		"other":                  "其他地区",
	}
	if label := labels[code]; label != "" {
		return label
	}
	return code
}

func contactSceneLabel(code string) string {
	labels := map[string]string{
		"text":       "文本与知识处理",
		"image":      "图片生成与理解",
		"video":      "视频生成与理解",
		"audio":      "音频与语音",
		"multimodal": "多模态应用",
		"other":      "其他场景",
	}
	if label := labels[code]; label != "" {
		return label
	}
	return code
}

func buildContactMessageCard(message *model.ContactMessage) map[string]interface{} {
	return buildContactCard(fmt.Sprintf("新的商务线索 #%d", message.Id), []string{
		"公司：" + message.Company,
		"联系人：" + message.Contact,
		"邮箱：" + message.Email,
		"地区：" + contactRegionLabel(message.Region),
		"预算：" + message.Budget,
		"场景：" + contactSceneLabel(message.Scene),
		"需求：" + truncateContactNotifyText(message.Requirements, contactRequirementsNotifyLimit),
		"提交时间：" + time.Unix(message.CreatedAt, 0).Local().Format("2006-01-02 15:04:05"),
	})
}

func sendContactCard(webhook, secret string, timeoutSeconds int, card map[string]interface{}) error {
	if err := ValidateContactWebhookURL(webhook); err != nil {
		return err
	}
	protection := &common.SSRFProtection{
		AllowPrivateIp:         false,
		DomainFilterMode:       true,
		DomainList:             []string{"open.feishu.cn", "open.larksuite.com"},
		IpFilterMode:           false,
		AllowedPorts:           []int{443},
		ApplyIPFilterForDomain: true,
	}
	if err := protection.ValidateURL(webhook); err != nil {
		return fmt.Errorf("飞书 Webhook 安全校验失败：%w", err)
	}
	payload := card
	if secret != "" {
		timestamp := time.Now().Unix()
		payload["timestamp"] = strconv.FormatInt(timestamp, 10)
		payload["sign"] = feishuContactSignature(timestamp, secret)
	}
	body, err := common.Marshal(payload)
	if err != nil {
		return err
	}
	client := &http.Client{
		Timeout: time.Duration(timeoutSeconds) * time.Second,
		CheckRedirect: func(_ *http.Request, _ []*http.Request) error {
			return http.ErrUseLastResponse
		},
	}
	req, err := http.NewRequest(http.MethodPost, webhook, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json; charset=utf-8")
	resp, err := client.Do(req)
	if err != nil {
		var requestError *url.Error
		if errors.As(err, &requestError) {
			return fmt.Errorf("飞书请求失败：%w", requestError.Err)
		}
		return fmt.Errorf("飞书请求失败")
	}
	defer resp.Body.Close()
	responseBody, err := io.ReadAll(io.LimitReader(resp.Body, 64*1024))
	if err != nil {
		return err
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("飞书接口返回 HTTP %d", resp.StatusCode)
	}
	var result feishuContactResponse
	if err := common.Unmarshal(responseBody, &result); err != nil {
		return fmt.Errorf("飞书接口响应格式不正确")
	}
	if result.Code != 0 {
		return fmt.Errorf("飞书接口返回错误：%s", truncateContactNotifyText(result.Msg, 300))
	}
	return nil
}

// SendContactTestNotification 发送测试卡片但不创建线索记录。
func SendContactTestNotification() error {
	setting := operation_setting.GetContactSetting()
	if strings.TrimSpace(setting.FeishuWebhook) == "" {
		return fmt.Errorf("请先填写飞书机器人 Webhook")
	}
	if err := ValidateContactWebhookURL(setting.FeishuWebhook); err != nil {
		return err
	}
	card := buildContactCard("飞书机器人测试消息", []string{
		"联系我们通知配置已生效。",
		"这是一条测试消息，不会创建商务线索。",
	})
	return sendContactCard(setting.FeishuWebhook, setting.FeishuSecret, setting.TimeoutSeconds, card)
}

// NotifyContactMessage 同步执行有限次投递，并持久化每次尝试结果。
func NotifyContactMessage(message *model.ContactMessage) error {
	setting := operation_setting.GetContactSetting()
	if !setting.NotifyEnabled || strings.TrimSpace(setting.FeishuWebhook) == "" {
		return model.UpdateContactMessageNotification(message.Id, model.ContactNotifyStatusSkipped, message.NotifyAttempts, "")
	}
	if err := ValidateContactWebhookURL(setting.FeishuWebhook); err != nil {
		_ = model.UpdateContactMessageNotification(message.Id, model.ContactNotifyStatusFailed, message.NotifyAttempts, err.Error())
		return err
	}

	card := buildContactMessageCard(message)
	attempts := message.NotifyAttempts
	var lastErr error
	for retry := 0; retry <= setting.MaxRetries; retry++ {
		if retry > 0 {
			time.Sleep(time.Duration(retry) * time.Second)
		}
		attempts++
		lastErr = sendContactCard(setting.FeishuWebhook, setting.FeishuSecret, setting.TimeoutSeconds, card)
		if lastErr == nil {
			return model.UpdateContactMessageNotification(message.Id, model.ContactNotifyStatusSuccess, attempts, "")
		}
		status := model.ContactNotifyStatusPending
		if retry == setting.MaxRetries {
			status = model.ContactNotifyStatusFailed
		}
		_ = model.UpdateContactMessageNotification(message.Id, status, attempts, truncateContactNotifyText(lastErr.Error(), 2000))
	}
	return lastErr
}

func DispatchContactNotification(id int) {
	gopool.Go(func() {
		message, err := model.GetContactMessageById(id)
		if err != nil {
			common.SysError(fmt.Sprintf("failed to load contact message %d for notification: %s", id, err.Error()))
			return
		}
		if err := NotifyContactMessage(message); err != nil {
			common.SysError(fmt.Sprintf("failed to notify contact message %d: %s", id, err.Error()))
		}
	})
}
