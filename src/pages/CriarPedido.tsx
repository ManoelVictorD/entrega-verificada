// CriarPedido.tsx — a loja cadastra o pedido e gera o link assinado.
//
// O pedido só é criado com o cofre desbloqueado: a assinatura ECDSA é feita
// na hora com a chave privada da loja (memória da sessão) e guardada junto
// com o pedido, mais a chave pública. Sem o cofre desbloqueado, não há
// assinatura — e o botão explica isso em vez de gerar um link sem selo.
import { useState } from 'react';
import { z } from 'zod';
import { saveStoreProfile, type StoreProfile } from '../lib/store';
import { getUnlockedPrivateKey, getUnlockedPublicKey, isVaultUnlocked, vaultExists } from '../lib/keyvault';
import {
  encodeOrderPayload, newOrderId, orderSchema, publicKeyParam, signOrder, verifyLinkHash, whatsappMessage,
  type Order, type StoredOrder,
} from '../lib/orders';
import { isValidCnpj } from '../lib/cnpj';
import { isValidPixKey, pixKeyType, pixKeyTypeLabel } from '../lib/pix';
import { normalizeTrackingCode } from '../lib/tracking';
import { Card, Field, SectionTitle, ghostBtn, inputClass, primaryBtn } from '../components/ui';
import VaultPanel from '../components/VaultPanel';
import { routeHref } from '../App';

const formSchema = z.object({
  storeName: z.string().trim().min(2, 'Informe o nome da loja.').max(80),
  storeCnpj: z.string().refine(isValidCnpj, 'CNPJ inválido — confira os dígitos.'),
  storePixKey: z.string().refine(isValidPixKey, 'Chave Pix inválida — use CPF, CNPJ, e-mail, telefone ou chave aleatória.'),
  customerName: z.string().trim().min(2, 'Informe o nome do cliente.').max(80),
  product: z.string().trim().min(2, 'Descreva o produto.').max(120),
  value: z.string().regex(/^\d+([.,]\d{1,2})?$/, 'Valor inválido — use só números, ex.: 89,90.'),
  trackingCode: z.string().trim().min(13).max(13),
});

type FormErrors = Partial<Record<keyof z.infer<typeof formSchema>, string>>;

export default function CriarPedido({
  orders, onChange, profile,
}: {
  orders: StoredOrder[];
  onChange: (next: StoredOrder[]) => void;
  profile: StoreProfile | null;
}) {
  const [storeName, setStoreName] = useState(profile?.name ?? '');
  const [storeCnpj, setStoreCnpj] = useState(profile?.cnpj ?? '');
  const [storePixKey, setStorePixKey] = useState(profile?.pixKey ?? '');
  const [customerName, setCustomerName] = useState('');
  const [product, setProduct] = useState('');
  const [value, setValue] = useState('');
  const [trackingCode, setTrackingCode] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState('');
  const [created, setCreated] = useState<StoredOrder | null>(null);
  const [copied, setCopied] = useState('');
  const [, forceVaultRefresh] = useState(0);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setFormError('');
    const privateKey = getUnlockedPrivateKey();
    const publicKey = getUnlockedPublicKey();
    if (!privateKey || !publicKey) {
      setFormError('Desbloqueie o cofre da loja antes de criar o pedido — sem a chave desbloqueada não dá para assinar o link.');
      return;
    }
    const parsed = formSchema.safeParse({
      storeName, storeCnpj, storePixKey, customerName, product, value, trackingCode,
    });
    if (!parsed.success) {
      const errs: FormErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof FormErrors;
        if (!errs[key]) errs[key] = issue.message;
      }
      // Rastreio: mensagem específica de formato.
      if (parsed.error.issues.some((i) => i.path[0] === 'trackingCode')) {
        errs.trackingCode = 'Código inválido — o formato dos Correios é AA123456789BR.';
      }
      setErrors(errs);
      setCreated(null);
      return;
    }
    setErrors({});
    const cents = Math.round(Number(value.replace(',', '.')) * 100);
    const order: Order = {
      id: newOrderId(),
      storeName: parsed.data.storeName,
      storeCnpj: parsed.data.storeCnpj,
      storePixKey: parsed.data.storePixKey,
      customerName: parsed.data.customerName,
      product: parsed.data.product,
      valueCents: cents,
      trackingCode: normalizeTrackingCode(parsed.data.trackingCode),
      status: 'postado',
      createdAt: new Date().toISOString(),
    };
    const validated = orderSchema.safeParse(order);
    if (!validated.success) {
      setErrors({ trackingCode: 'Não foi possível validar o pedido — confira os campos.' });
      return;
    }
    const sig = await signOrder(privateKey, validated.data);
    const stored: StoredOrder = { ...validated.data, sig, pub: publicKeyParam(publicKey) };
    saveStoreProfile({ name: order.storeName, cnpj: order.storeCnpj, pixKey: order.storePixKey });
    onChange([stored, ...orders]);
    setCreated(stored);
    setCustomerName('');
    setProduct('');
    setValue('');
    setTrackingCode('');
  }

  const createdUrl = created
    ? `${window.location.origin}${window.location.pathname}${verifyLinkHash(created)}`
    : '';
  const pixType = storePixKey.trim() ? pixKeyType(storePixKey) : null;

  async function copy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      window.setTimeout(() => setCopied(''), 2500);
    } catch {
      setCopied('erro');
      window.setTimeout(() => setCopied(''), 2500);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-seal-900">Criar pedido</h1>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-soft">
          Preencha os dados da loja e do pedido. O app valida o CNPJ, a chave Pix e o código de
          rastreio antes de gerar o link — um dado errado não vira link.
        </p>
      </div>

      <Card>
        <VaultPanel onChange={() => forceVaultRefresh((n) => n + 1)} />
        {!isVaultUnlocked() && vaultExists() ? (
          <p className="mt-2 text-xs text-ink-soft">
            Desbloqueie o cofre com a senha da loja para assinar o pedido. A senha nunca é guardada.
          </p>
        ) : null}
      </Card>

      <form onSubmit={submit} noValidate>
        <Card className="space-y-4">
          <SectionTitle hint="Os dados da loja ficam guardados neste navegador e já vêm preenchidos no próximo pedido.">
            Dados da loja
          </SectionTitle>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome da loja" error={errors.storeName}>
              <input className={inputClass} value={storeName} onChange={(e) => setStoreName(e.target.value)} placeholder="Ex.: Papelaria Horizonte" autoComplete="organization" />
            </Field>
            <Field label="CNPJ da loja" hint="Validado com os dígitos verificadores." error={errors.storeCnpj}>
              <input className={inputClass} value={storeCnpj} onChange={(e) => setStoreCnpj(e.target.value)} placeholder="00.000.000/0001-00" inputMode="numeric" autoComplete="off" />
            </Field>
          </div>
          <Field
            label="Chave Pix da loja"
            hint={pixType && pixType !== 'invalida' ? `Tipo detectado: ${pixKeyTypeLabel(pixType)}.` : 'CPF, CNPJ, e-mail, telefone celular ou chave aleatória.'}
            error={errors.storePixKey}
          >
            <input className={inputClass} value={storePixKey} onChange={(e) => setStorePixKey(e.target.value)} placeholder="Ex.: contato@loja.com.br" autoComplete="off" />
          </Field>

          <div className="rule-double pt-4">
            <SectionTitle hint="O que o cliente vai conferir na página de verificação.">
              Dados do pedido
            </SectionTitle>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome do cliente" error={errors.customerName}>
              <input className={inputClass} value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Ex.: Ana Souza" autoComplete="name" />
            </Field>
            <Field label="Produto" error={errors.product}>
              <input className={inputClass} value={product} onChange={(e) => setProduct(e.target.value)} placeholder="Ex.: Kit papelaria criativa" />
            </Field>
            <Field label="Valor total (R$)" hint="Ex.: 89,90 — sem o R$." error={errors.value}>
              <input className={inputClass} value={value} onChange={(e) => setValue(e.target.value)} placeholder="89,90" inputMode="decimal" />
            </Field>
            <Field label="Código de rastreio" hint="Formato dos Correios: 2 letras + 9 números + 2 letras." error={errors.trackingCode}>
              <input className={inputClass} value={trackingCode} onChange={(e) => setTrackingCode(e.target.value.toUpperCase())} placeholder="AA123456789BR" maxLength={13} autoComplete="off" />
            </Field>
          </div>
          {formError ? (
            <p className="text-sm font-semibold text-alert-700" role="alert">
              {formError}
            </p>
          ) : null}
          <div>
            <button type="submit" className={primaryBtn}>
              Gerar link verificado
            </button>
          </div>
        </Card>
      </form>

      {created ? (
        <Card className="border-2 border-seal-800">
          <h2 className="font-display text-xl font-bold text-seal-900">Link verificado gerado</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Pedido <strong>{created.id}</strong> · {created.product} ·{' '}
            {(created.valueCents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
          </p>
          <label className="mt-4 block">
            <span className="block text-sm font-semibold">Link para compartilhar no WhatsApp</span>
            <input className={`${inputClass} mt-1`} value={createdUrl} readOnly onFocus={(e) => e.target.select()} />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={primaryBtn} onClick={() => copy(createdUrl, 'link')}>
              {copied === 'link' ? 'Link copiado!' : 'Copiar link'}
            </button>
            <button type="button" className={ghostBtn} onClick={() => copy(whatsappMessage(created, createdUrl), 'zap')}>
              {copied === 'zap' ? 'Mensagem copiada!' : 'Copiar mensagem do WhatsApp'}
            </button>
            <a className={ghostBtn} href={routeHref({ name: 'verificar', pid: created.id, sig: created.sig, pub: created.pub, d: encodeOrderPayload(created) })}>
              Abrir página do cliente
            </a>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-ink-soft">
            O link leva o pedido assinado inteiro e abre em qualquer aparelho. Se alguém
            alterar qualquer dado, a assinatura quebra. Para o cliente confirmar que é a sua
            loja (e não um golpista com chave própria), publique o fingerprint da chave no
            canal oficial da loja — é ele que o cliente confere na página antes de pagar.
          </p>
        </Card>
      ) : null}
    </div>
  );
}
