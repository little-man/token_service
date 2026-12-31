package model

import (
	"time"

	"github.com/QuantumNous/new-api/common"
)

const (
	ContactMessageStatusNew        = "new"
	ContactMessageStatusProcessing = "processing"
	ContactMessageStatusClosed     = "closed"

	ContactNotifyStatusPending = "pending"
	ContactNotifyStatusSuccess = "success"
	ContactNotifyStatusFailed  = "failed"
	ContactNotifyStatusSkipped = "skipped"
)

// ContactMessage 保存公开联系页提交的商务需求。UserId 为 0 表示访客提交。
type ContactMessage struct {
	Id              int    `json:"id" gorm:"primaryKey;autoIncrement"`
	Company         string `json:"company" gorm:"type:varchar(120);not null"`
	Contact         string `json:"contact" gorm:"type:varchar(80);not null"`
	Email           string `json:"email" gorm:"type:varchar(160);not null"`
	Region          string `json:"region" gorm:"type:varchar(40);not null"`
	Budget          string `json:"budget" gorm:"type:varchar(120);not null"`
	Scene           string `json:"scene" gorm:"type:varchar(40);not null"`
	Requirements    string `json:"requirements" gorm:"type:text;not null"`
	PrivacyAccepted bool   `json:"privacy_accepted" gorm:"not null"`
	Locale          string `json:"locale" gorm:"type:varchar(16);not null;default:''"`
	UserId          int    `json:"user_id" gorm:"not null;default:0"`
	ClientIp        string `json:"client_ip" gorm:"type:varchar(64);not null;default:''"`
	UserAgent       string `json:"user_agent" gorm:"type:varchar(512);not null;default:''"`
	Status          string `json:"status" gorm:"type:varchar(16);not null;default:'new';index:idx_contact_messages_status_created_at,priority:1"`
	AdminNote       string `json:"admin_note" gorm:"type:text"`
	NotifyStatus    string `json:"notify_status" gorm:"type:varchar(16);not null;default:'pending';index:idx_contact_messages_notify_created_at,priority:1"`
	NotifyAttempts  int    `json:"notify_attempts" gorm:"not null;default:0"`
	NotifyError     string `json:"notify_error" gorm:"type:text"`
	NotifiedAt      *int64 `json:"notified_at" gorm:"type:bigint"`
	CreatedAt       int64  `json:"created_at" gorm:"type:bigint;not null;index:idx_contact_messages_created_at;index:idx_contact_messages_status_created_at,priority:2;index:idx_contact_messages_notify_created_at,priority:2"`
	UpdatedAt       int64  `json:"updated_at" gorm:"type:bigint;not null"`
}

func (ContactMessage) TableName() string {
	return "contact_messages"
}

func CreateContactMessage(message *ContactMessage) error {
	now := time.Now().Unix()
	message.CreatedAt = now
	message.UpdatedAt = now
	if message.Status == "" {
		message.Status = ContactMessageStatusNew
	}
	if message.NotifyStatus == "" {
		message.NotifyStatus = ContactNotifyStatusPending
	}
	return DB.Create(message).Error
}

func GetContactMessageById(id int) (*ContactMessage, error) {
	var message ContactMessage
	if err := DB.First(&message, id).Error; err != nil {
		return nil, err
	}
	return &message, nil
}

// ListContactMessages 使用参数化查询兼容 SQLite、MySQL 和 PostgreSQL。
func ListContactMessages(pageInfo *common.PageInfo, status, notifyStatus, keyword string, startTime, endTime int64) ([]*ContactMessage, int64, error) {
	query := DB.Model(&ContactMessage{})
	if status != "" {
		query = query.Where("status = ?", status)
	}
	if notifyStatus != "" {
		query = query.Where("notify_status = ?", notifyStatus)
	}
	if keyword != "" {
		like := "%" + keyword + "%"
		query = query.Where(
			"(company LIKE ? OR contact LIKE ? OR email LIKE ? OR requirements LIKE ?)",
			like, like, like, like,
		)
	}
	if startTime > 0 {
		query = query.Where("created_at >= ?", startTime)
	}
	if endTime > 0 {
		query = query.Where("created_at <= ?", endTime)
	}

	var total int64
	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}
	messages := make([]*ContactMessage, 0)
	err := query.Order("created_at DESC").Order("id DESC").
		Limit(pageInfo.GetPageSize()).Offset(pageInfo.GetStartIdx()).
		Find(&messages).Error
	return messages, total, err
}

func UpdateContactMessageAdmin(id int, status, adminNote string) error {
	return DB.Model(&ContactMessage{}).Where("id = ?", id).Updates(map[string]interface{}{
		"status":     status,
		"admin_note": adminNote,
		"updated_at": time.Now().Unix(),
	}).Error
}

func UpdateContactMessageNotification(id int, status string, attempts int, notifyError string) error {
	updates := map[string]interface{}{
		"notify_status":   status,
		"notify_attempts": attempts,
		"notify_error":    notifyError,
		"updated_at":      time.Now().Unix(),
	}
	if status == ContactNotifyStatusSuccess {
		updates["notified_at"] = time.Now().Unix()
	}
	return DB.Model(&ContactMessage{}).Where("id = ?", id).Updates(updates).Error
}
