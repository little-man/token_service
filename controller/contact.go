package controller

import (
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/gin-gonic/gin"
)

var contactEmailPattern = regexp.MustCompile(`^[^\s@]+@[^\s@]+\.[^\s@]+$`)

var contactRegionCodes = map[string]struct{}{
	"mainland-china": {}, "hong-kong-macao-taiwan": {}, "asia-pacific": {},
	"europe": {}, "north-america": {}, "other": {},
}

var contactSceneCodes = map[string]struct{}{
	"text": {}, "image": {}, "video": {}, "audio": {}, "multimodal": {}, "other": {},
}

type submitContactMessageRequest struct {
	Company         string `json:"company"`
	Contact         string `json:"contact"`
	Email           string `json:"email"`
	Region          string `json:"region"`
	Budget          string `json:"budget"`
	Scene           string `json:"scene"`
	Requirements    string `json:"requirements"`
	PrivacyAccepted bool   `json:"privacy_accepted"`
	Locale          string `json:"locale"`
}

func validateContactText(value, field string, min, max int) (string, string) {
	value = strings.TrimSpace(value)
	length := utf8.RuneCountInString(value)
	if length < min {
		return value, field + "内容过短"
	}
	if length > max {
		return value, field + "内容过长"
	}
	return value, ""
}

func normalizeContactMessageRequest(req *submitContactMessageRequest) string {
	var errMsg string
	if req.Company, errMsg = validateContactText(req.Company, "公司名称", 2, 120); errMsg != "" {
		return errMsg
	}
	if req.Contact, errMsg = validateContactText(req.Contact, "联系人姓名", 2, 80); errMsg != "" {
		return errMsg
	}
	req.Email = strings.TrimSpace(req.Email)
	if !contactEmailPattern.MatchString(req.Email) || utf8.RuneCountInString(req.Email) > 160 {
		return "请输入有效的邮箱地址"
	}
	req.Region = strings.TrimSpace(req.Region)
	if _, ok := contactRegionCodes[req.Region]; !ok {
		return "请选择有效的所在地区"
	}
	if req.Budget, errMsg = validateContactText(req.Budget, "预算范围", 1, 120); errMsg != "" {
		return errMsg
	}
	req.Scene = strings.TrimSpace(req.Scene)
	if _, ok := contactSceneCodes[req.Scene]; !ok {
		return "请选择有效的使用场景"
	}
	if req.Requirements, errMsg = validateContactText(req.Requirements, "需求描述", 10, 3000); errMsg != "" {
		return errMsg
	}
	if !req.PrivacyAccepted {
		return "请确认隐私政策与信息使用说明"
	}
	req.Locale = strings.TrimSpace(req.Locale)
	if utf8.RuneCountInString(req.Locale) > 16 {
		req.Locale = string([]rune(req.Locale)[:16])
	}
	return ""
}

func SubmitContactMessage(c *gin.Context) {
	if !operation_setting.IsContactEnabled() {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": "在线提交服务暂未开放"})
		return
	}
	var req submitContactMessageRequest
	if err := common.DecodeJson(c.Request.Body, &req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "无效的请求参数"})
		return
	}
	if errMsg := normalizeContactMessageRequest(&req); errMsg != "" {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": errMsg})
		return
	}
	message := &model.ContactMessage{
		Company:         req.Company,
		Contact:         req.Contact,
		Email:           req.Email,
		Region:          req.Region,
		Budget:          req.Budget,
		Scene:           req.Scene,
		Requirements:    req.Requirements,
		PrivacyAccepted: req.PrivacyAccepted,
		Locale:          req.Locale,
		UserId:          c.GetInt("id"),
		ClientIp:        c.ClientIP(),
		UserAgent:       truncateContactRequestValue(c.Request.UserAgent(), 512),
		Status:          model.ContactMessageStatusNew,
		NotifyStatus:    model.ContactNotifyStatusPending,
	}
	if err := model.CreateContactMessage(message); err != nil {
		common.ApiError(c, err)
		return
	}
	service.DispatchContactNotification(message.Id)
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "需求已提交，我们会尽快与您联系。",
		"data":    gin.H{"id": message.Id},
	})
}

func truncateContactRequestValue(value string, limit int) string {
	if utf8.RuneCountInString(value) <= limit {
		return value
	}
	return string([]rune(value)[:limit])
}

func validContactStatus(status string) bool {
	return status == model.ContactMessageStatusNew ||
		status == model.ContactMessageStatusProcessing ||
		status == model.ContactMessageStatusClosed
}

func validContactNotifyStatus(status string) bool {
	return status == model.ContactNotifyStatusPending ||
		status == model.ContactNotifyStatusSuccess ||
		status == model.ContactNotifyStatusFailed ||
		status == model.ContactNotifyStatusSkipped
}

func AdminListContactMessages(c *gin.Context) {
	status := strings.TrimSpace(c.Query("status"))
	notifyStatus := strings.TrimSpace(c.Query("notify_status"))
	if status != "" && !validContactStatus(status) {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": "无效的跟进状态"})
		return
	}
	if notifyStatus != "" && !validContactNotifyStatus(notifyStatus) {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": "无效的通知状态"})
		return
	}
	startTime, _ := strconv.ParseInt(c.Query("start_time"), 10, 64)
	endTime, _ := strconv.ParseInt(c.Query("end_time"), 10, 64)
	keyword := truncateContactRequestValue(strings.TrimSpace(c.Query("keyword")), 100)
	pageInfo := common.GetPageQuery(c)
	messages, total, err := model.ListContactMessages(pageInfo, status, notifyStatus, keyword, startTime, endTime)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	pageInfo.SetTotal(int(total))
	pageInfo.SetItems(messages)
	c.JSON(http.StatusOK, gin.H{"success": true, "message": "", "data": pageInfo})
}

func AdminGetContactMessage(c *gin.Context) {
	id, err := strconv.Atoi(c.Query("id"))
	if err != nil || id <= 0 {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": "无效的线索 ID"})
		return
	}
	message, err := model.GetContactMessageById(id)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "message": "", "data": message})
}

type adminContactMessageRequest struct {
	Id        int    `json:"id"`
	Status    string `json:"status"`
	AdminNote string `json:"admin_note"`
}

func AdminUpdateContactMessage(c *gin.Context) {
	var req adminContactMessageRequest
	if err := common.DecodeJson(c.Request.Body, &req); err != nil || req.Id <= 0 || !validContactStatus(req.Status) {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": "无效的线索 ID 或跟进状态"})
		return
	}
	if utf8.RuneCountInString(req.AdminNote) > 5000 {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": "管理员备注不能超过 5000 个字符"})
		return
	}
	if _, err := model.GetContactMessageById(req.Id); err != nil {
		common.ApiError(c, err)
		return
	}
	if err := model.UpdateContactMessageAdmin(req.Id, req.Status, strings.TrimSpace(req.AdminNote)); err != nil {
		common.ApiError(c, err)
		return
	}
	common.SysLog("contact message updated by admin " + strconv.Itoa(c.GetInt("id")) + ", message " + strconv.Itoa(req.Id))
	c.JSON(http.StatusOK, gin.H{"success": true, "message": "保存成功"})
}

func AdminResendContactMessage(c *gin.Context) {
	var req adminContactMessageRequest
	if err := common.DecodeJson(c.Request.Body, &req); err != nil || req.Id <= 0 {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": "无效的线索 ID"})
		return
	}
	setting := operation_setting.GetContactSetting()
	if !setting.NotifyEnabled || strings.TrimSpace(setting.FeishuWebhook) == "" {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": "飞书通知未启用或 Webhook 未配置"})
		return
	}
	message, err := model.GetContactMessageById(req.Id)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	if err := service.NotifyContactMessage(message); err != nil {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": err.Error()})
		return
	}
	common.SysLog("contact message notification resent by admin " + strconv.Itoa(c.GetInt("id")) + ", message " + strconv.Itoa(req.Id))
	c.JSON(http.StatusOK, gin.H{"success": true, "message": "通知已发送"})
}

type contactSettingRequest struct {
	Enabled        bool   `json:"enabled"`
	NotifyEnabled  bool   `json:"notify_enabled"`
	FeishuWebhook  string `json:"feishu_webhook"`
	FeishuSecret   string `json:"feishu_secret"`
	TimeoutSeconds int    `json:"timeout_seconds"`
	MaxRetries     int    `json:"max_retries"`
}

func GetContactSettings(c *gin.Context) {
	setting := operation_setting.GetContactSetting()
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "",
		"data": gin.H{
			"enabled":            setting.Enabled,
			"notify_enabled":     setting.NotifyEnabled,
			"feishu_webhook":     common.MaskCredentialForAdminDisplay(setting.FeishuWebhook),
			"feishu_secret":      common.MaskCredentialForAdminDisplay(setting.FeishuSecret),
			"webhook_configured": strings.TrimSpace(setting.FeishuWebhook) != "",
			"secret_configured":  strings.TrimSpace(setting.FeishuSecret) != "",
			"timeout_seconds":    setting.TimeoutSeconds,
			"max_retries":        setting.MaxRetries,
		},
	})
}

func UpdateContactSettings(c *gin.Context) {
	var req contactSettingRequest
	if err := common.DecodeJson(c.Request.Body, &req); err != nil {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": "无效的配置参数"})
		return
	}
	if req.TimeoutSeconds < 2 || req.TimeoutSeconds > 30 {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": "请求超时时间必须在 2 到 30 秒之间"})
		return
	}
	if req.MaxRetries < 0 || req.MaxRetries > 5 {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": "失败重试次数必须在 0 到 5 次之间"})
		return
	}
	current := operation_setting.GetContactSetting()
	req.FeishuWebhook = strings.TrimSpace(req.FeishuWebhook)
	if req.FeishuWebhook != "" && common.IsMaskedKeyDisplay(req.FeishuWebhook, current.FeishuWebhook) {
		req.FeishuWebhook = current.FeishuWebhook
	}
	if common.IsMaskedKeyDisplay(req.FeishuSecret, current.FeishuSecret) {
		req.FeishuSecret = current.FeishuSecret
	} else {
		req.FeishuSecret = strings.TrimSpace(req.FeishuSecret)
	}
	if err := service.ValidateContactWebhookURL(req.FeishuWebhook); err != nil {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": err.Error()})
		return
	}
	if req.NotifyEnabled && req.FeishuWebhook == "" {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": "启用飞书通知前请填写 Webhook"})
		return
	}
	updates := map[string]string{
		"contact_setting.enabled":         strconv.FormatBool(req.Enabled),
		"contact_setting.notify_enabled":  strconv.FormatBool(req.NotifyEnabled),
		"contact_setting.feishu_webhook":  req.FeishuWebhook,
		"contact_setting.feishu_secret":   req.FeishuSecret,
		"contact_setting.timeout_seconds": strconv.Itoa(req.TimeoutSeconds),
		"contact_setting.max_retries":     strconv.Itoa(req.MaxRetries),
	}
	for key, value := range updates {
		if err := model.UpdateOption(key, value); err != nil {
			common.ApiError(c, err)
			return
		}
	}
	common.SysLog("contact notification settings updated by root " + strconv.Itoa(c.GetInt("id")))
	c.JSON(http.StatusOK, gin.H{"success": true, "message": "保存成功"})
}

func TestContactNotification(c *gin.Context) {
	if err := service.SendContactTestNotification(); err != nil {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "message": "测试消息已发送"})
}
