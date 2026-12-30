/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

package controller

import (
	"strconv"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/setting"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/gin-gonic/gin"
)

func rechargeOnlinePayEnabled() bool {
	return (operation_setting.OnlinePayProvider == "yipay" &&
		(operation_setting.YipayRequestURL != "" || operation_setting.PayAddress != "") &&
		operation_setting.YipayMchNo != "" && operation_setting.YipayAppId != "" && operation_setting.YipayAppSecret != "") ||
		(operation_setting.OnlinePayProvider != "yipay" && operation_setting.PayAddress != "" &&
			operation_setting.EpayId != "" && operation_setting.EpayKey != "")
}

func rechargeWaffoEnabled() bool {
	return setting.WaffoEnabled && ((!setting.WaffoSandbox && setting.WaffoApiKey != "" &&
		setting.WaffoPrivateKey != "" && setting.WaffoPublicCert != "") ||
		(setting.WaffoSandbox && setting.WaffoSandboxApiKey != "" && setting.WaffoSandboxPrivateKey != "" && setting.WaffoSandboxPublicCert != ""))
}

func rechargePublicMethod(name, methodType, color, minimum, maximum string) map[string]string {
	method := map[string]string{
		"name":      name,
		"type":      methodType,
		"color":     color,
		"min_topup": minimum,
	}
	if maximum != "" {
		method["max_topup"] = maximum
	}
	return method
}

func buildRechargePublicConfig() service.RechargeCatalog {
	catalog := service.GetRechargeCatalog()
	methods := make([]map[string]string, 0)
	if rechargeOnlinePayEnabled() {
		for _, configured := range operation_setting.PayMethods {
			methodType := configured["type"]
			if methodType == PaymentMethodStripe || methodType == PaymentMethodAntom || methodType == "waffo" {
				continue
			}
			method := make(map[string]string, len(configured))
			for key, value := range configured {
				method[key] = value
			}
			if method["max_topup"] == "" {
				if maximum := operation_setting.GetPayMethodMaxTopup(methodType); maximum > 0 {
					method["max_topup"] = strconv.FormatInt(maximum, 10)
				}
			}
			methods = append(methods, method)
		}
	}
	if setting.StripeApiSecret != "" && setting.StripeWebhookSecret != "" {
		methods = append(methods, rechargePublicMethod(
			"Stripe", PaymentMethodStripe, "rgba(var(--semi-purple-5), 1)",
			strconv.Itoa(setting.StripeMinTopUp), "10000",
		))
	}
	if setting.AntomReady() {
		methods = append(methods, rechargePublicMethod(
			"Antom 收银台", PaymentMethodAntom, "rgba(var(--semi-blue-5), 1)",
			strconv.Itoa(setting.AntomMinTopUp), "10000",
		))
	}
	if rechargeWaffoEnabled() {
		methods = append(methods, rechargePublicMethod(
			"Waffo (Global Payment)", "waffo", "rgba(var(--semi-blue-5), 1)",
			strconv.Itoa(setting.WaffoMinTopUp), "",
		))
	}
	catalog.PaymentMethods = methods

	var maximumCents int64
	hasUnlimitedMethod := false
	for _, method := range methods {
		maximum, err := strconv.ParseInt(method["max_topup"], 10, 64)
		if err != nil || maximum <= 0 {
			hasUnlimitedMethod = true
			continue
		}
		if cents := maximum * 100; cents > maximumCents {
			maximumCents = cents
		}
	}
	if len(methods) > 0 {
		if hasUnlimitedMethod {
			catalog.MaxAmountCents = 0
		} else {
			catalog.MaxAmountCents = maximumCents
		}
	}
	return catalog
}

func GetRechargeConfig(c *gin.Context) {
	common.ApiSuccess(c, buildRechargePublicConfig())
}
