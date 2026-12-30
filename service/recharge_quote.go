/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

package service

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"strconv"
	"strings"
)

const rechargeRuleVersion = "gemrouter-recharge-v1"

type RechargePlanRequest struct {
	PlanID                   string `json:"plan_id,omitempty"`
	AmountCents              int64  `json:"amount_cents,omitempty"`
	ExpectedQuoteFingerprint string `json:"expected_quote_fingerprint,omitempty"`
	ClientRequestID          string `json:"client_request_id,omitempty"`
}

type RechargePlan struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	AmountCents int64  `json:"amountCents"`
	BonusRate   int    `json:"bonusRate"`
}

type RechargeTier struct {
	MinimumCents int64 `json:"minimumCents"`
	BonusRate    int   `json:"bonusRate"`
}

type RechargeCatalog struct {
	Currency          string              `json:"currency"`
	MaxAmountCents    int64               `json:"maxAmountCents"`
	Plans             []RechargePlan      `json:"plans"`
	Tiers             []RechargeTier      `json:"tiers"`
	QuickAmountsCents []int64             `json:"quickAmountsCents"`
	PaymentMethods    []map[string]string `json:"paymentMethods"`
}

type RechargePlanQuote struct {
	PlanID      string  `json:"plan_id"`
	PlanName    string  `json:"plan_name"`
	AmountCents int64   `json:"amount_cents"`
	BonusCents  int64   `json:"bonus_cents"`
	CreditCents int64   `json:"credit_cents"`
	BonusRate   int     `json:"bonus_rate"`
	PayAmount   float64 `json:"-"`
	PayCurrency string  `json:"-"`
	QuotaToAdd  int     `json:"-"`
}

func GetRechargeCatalog() RechargeCatalog {
	return RechargeCatalog{
		Currency:       "USD",
		MaxAmountCents: 10000000,
		Plans: []RechargePlan{
			{ID: "trial", Name: "体验版", AmountCents: 2000, BonusRate: 0},
			{ID: "main", Name: "主力版", AmountCents: 50000, BonusRate: 6},
			{ID: "group", Name: "团队版", AmountCents: 200000, BonusRate: 10},
			{ID: "custom", Name: "自定义充值", AmountCents: 0, BonusRate: 0},
		},
		Tiers: []RechargeTier{
			{MinimumCents: 200000, BonusRate: 10},
			{MinimumCents: 100000, BonusRate: 8},
			{MinimumCents: 50000, BonusRate: 6},
			{MinimumCents: 30000, BonusRate: 5},
			{MinimumCents: 10000, BonusRate: 3},
		},
		QuickAmountsCents: []int64{10000, 30000, 50000, 100000, 200000},
		PaymentMethods:    []map[string]string{},
	}
}

func CalculateRechargePlanQuote(planID string, amountCents int64) (*RechargePlanQuote, error) {
	if amountCents > 1000000000000 {
		return nil, errors.New("充值金额超过平台允许范围")
	}
	catalog := GetRechargeCatalog()
	if planID != "custom" {
		for _, plan := range catalog.Plans {
			if plan.ID != planID {
				continue
			}
			if amountCents != plan.AmountCents {
				return nil, errors.New("套餐金额与平台规则不一致")
			}
			bonus := (amountCents*int64(plan.BonusRate) + 50) / 100
			return &RechargePlanQuote{
				PlanID:      plan.ID,
				PlanName:    plan.Name,
				AmountCents: amountCents,
				BonusCents:  bonus,
				CreditCents: amountCents + bonus,
				BonusRate:   plan.BonusRate,
			}, nil
		}
		return nil, errors.New("充值套餐不存在")
	}

	if amountCents < 10000 {
		return nil, errors.New("自定义充值最低为 100 美元")
	}
	for _, tier := range catalog.Tiers {
		if amountCents < tier.MinimumCents {
			continue
		}
		bonus := (amountCents*int64(tier.BonusRate) + 50) / 100
		return &RechargePlanQuote{
			PlanID:      "custom",
			PlanName:    "自定义充值",
			AmountCents: amountCents,
			BonusCents:  bonus,
			CreditCents: amountCents + bonus,
			BonusRate:   tier.BonusRate,
		}, nil
	}
	return nil, errors.New("自定义充值最低为 100 美元")
}

func FinalizeRechargeQuoteFingerprint(quote *RechargePlanQuote) string {
	parts := []string{
		rechargeRuleVersion,
		quote.PlanID,
		strconv.FormatInt(quote.AmountCents, 10),
		strconv.FormatInt(quote.BonusCents, 10),
		strconv.FormatInt(quote.CreditCents, 10),
		quote.PayCurrency,
		strconv.FormatFloat(quote.PayAmount, 'f', 2, 64),
		strconv.Itoa(quote.QuotaToAdd),
	}
	digest := sha256.Sum256([]byte(strings.Join(parts, "|")))
	return hex.EncodeToString(digest[:])
}
