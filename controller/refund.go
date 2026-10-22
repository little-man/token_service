package controller

import (
	"net/http"
	"strconv"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
)

// GetRefundInfo godoc
// @Summary      财务系统查询用户退款信息
// @Description  根据 user_id 返回用户余额和充值记录，用于财务系统退款核对
// @Tags         用户
// @Accept       json
// @Produce      json
// @Param        user_id  query     int  true  "用户ID"
// @Param        api_key  header    string  true  "API Key"
// @Success      200  {object}  common.ApiResult
// @Router       /api/user/refund-info [get]
func GetRefundInfo(c *gin.Context) {
	userIdStr := c.Query("user_id")
	if userIdStr == "" {
		common.ApiErrorMsg(c, "缺少 user_id 参数")
		return
	}
	userId, err := strconv.Atoi(userIdStr)
	if err != nil || userId <= 0 {
		common.ApiErrorMsg(c, "user_id 格式错误")
		return
	}

	user, err := model.GetUserById(userId, false)
	if err != nil || user == nil {
		common.ApiErrorMsg(c, "用户不存在")
		return
	}

	pageInfo := &common.PageInfo{Page: 1, PageSize: 9999}
	topUps, _, err := model.GetUserTopUps(userId, pageInfo, "", "")
	if err != nil {
		common.ApiErrorMsg(c, "查询充值记录失败")
		return
	}

	type TopUpItem struct {
		TradeNo       string  `json:"trade_no"`
		PaymentMethod string  `json:"payment_method"`
		Money         float64 `json:"money"`
		QuotaToAdd    int     `json:"quota_to_add"`
		Status        string  `json:"status"`
		CreateTime    int64   `json:"create_time"`
		CompleteTime  int64   `json:"complete_time"`
	}

	items := make([]TopUpItem, 0, len(topUps))
	for _, t := range topUps {
		items = append(items, TopUpItem{
			TradeNo:       t.TradeNo,
			PaymentMethod: t.PaymentMethod,
			Money:         t.Money,
			QuotaToAdd:    t.QuotaToAdd,
			Status:        t.Status,
			CreateTime:    t.CreateTime,
			CompleteTime:  t.CompleteTime,
		})
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"user_id":      user.Id,
			"username":     user.Username,
			"balance_rmb":  float64(user.Quota) / common.QuotaPerUnit,
			"top_ups":      items,
		},
	})
}
