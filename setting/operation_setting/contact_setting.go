package operation_setting

import "github.com/QuantumNous/new-api/setting/config"

// ContactSetting 控制公开商务表单和飞书群机器人通知。
type ContactSetting struct {
	Enabled        bool   `json:"enabled"`
	NotifyEnabled  bool   `json:"notify_enabled"`
	FeishuWebhook  string `json:"feishu_webhook"`
	FeishuSecret   string `json:"feishu_secret"`
	TimeoutSeconds int    `json:"timeout_seconds"`
	MaxRetries     int    `json:"max_retries"`
}

var contactSetting = ContactSetting{
	Enabled:        false,
	NotifyEnabled:  false,
	TimeoutSeconds: 5,
	MaxRetries:     3,
}

func init() {
	config.GlobalConfig.Register("contact_setting", &contactSetting)
}

func GetContactSetting() *ContactSetting {
	return &contactSetting
}

func IsContactEnabled() bool {
	return contactSetting.Enabled
}
