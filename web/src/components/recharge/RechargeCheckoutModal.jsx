/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import { Button, Modal, Tag } from '@douyinfe/semi-ui';
import { CreditCard } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatRechargeMoney } from './rechargeRules';

export default function RechargeCheckoutModal({
  open,
  calculation,
  paymentMethods = [],
  onCancel,
  onContinue,
  continueLabel,
  loading = false,
  notice = '',
}) {
  const { t } = useTranslation();
  return (
    <Modal
      title={
        <span className='gr-recharge-modal-title'>
          <CreditCard size={18} aria-hidden='true' />
          {t('充值确认')}
        </span>
      }
      visible={open}
      onCancel={onCancel}
      maskClosable={false}
      centered
      size='small'
      footer={null}
      className='gr-recharge-checkout-modal'
    >
      {calculation?.valid ? (
        <div className='gr-recharge-checkout'>
          <div className='gr-recharge-checkout-plan'>
            {t(calculation.planName)}
          </div>
          <dl>
            <div>
              <dt>{t('本次支付')}</dt>
              <dd>{formatRechargeMoney(calculation.amountCents)}</dd>
            </div>
            <div>
              <dt>{t('平台赠送')}</dt>
              <dd>+{formatRechargeMoney(calculation.bonusCents)}</dd>
            </div>
            <div className='is-total'>
              <dt>{t('本次到账')}</dt>
              <dd>{formatRechargeMoney(calculation.creditCents)}</dd>
            </div>
          </dl>
          <section aria-label={t('可用支付方式')}>
            <h3>{t('可用支付方式')}</h3>
            {paymentMethods.length ? (
              <div className='gr-recharge-payment-tags'>
                {paymentMethods.map((method) => (
                  <Tag key={method.type} color='blue' size='large'>
                    {method.name || method.type}
                  </Tag>
                ))}
              </div>
            ) : (
              <p className='gr-recharge-muted'>
                {t('登录后按账户与渠道限额确认可用支付方式')}
              </p>
            )}
          </section>
          {notice ? <p className='gr-recharge-notice'>{notice}</p> : null}
          <p className='gr-recharge-muted'>
            {t(
              '此处仅核对充值明细，尚未付款。最终金额以服务端再次确认的报价为准。',
            )}
          </p>
          <div className='gr-recharge-modal-actions'>
            <Button onClick={onCancel}>{t('取消')}</Button>
            <Button
              type='primary'
              theme='solid'
              loading={loading}
              onClick={onContinue}
            >
              {continueLabel || t('前往钱包继续')}
            </Button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
