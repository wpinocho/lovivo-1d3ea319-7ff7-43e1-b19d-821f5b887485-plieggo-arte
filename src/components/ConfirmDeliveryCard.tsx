import { useState, type FormEvent } from 'react'
import { AlertTriangle, CheckCircle2, MapPin, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { callEdgeWithStatus } from '@/lib/edge'
import { isFakeOrMissingPhone, normalizeMxPhone } from '@/lib/phoneQuality'

export interface ContactOrderUpdate {
  contact_phone?: string | null
  shipping_address?: Record<string, any> | null
  contact_confirmed_at?: string | null
}

interface ConfirmDeliveryCardProps {
  checkoutToken: string
  shippingAddress?: Record<string, any> | null
  phone?: string | null
  source: 'thank_you' | 'email_link'
  contactConfirmedAt?: string | null
  onSaved?: (order: ContactOrderUpdate) => void
}

const LOCKED_MESSAGE = 'Tu pedido ya fue enviado; escríbenos para cambios.'
const GENERIC_ERROR = 'No pudimos guardar tus datos. Inténtalo de nuevo en un momento.'

const storageKey = (token: string) => `contact_confirmed:${token}`

function readConfirmedFlag(token: string): boolean {
  try {
    return localStorage.getItem(storageKey(token)) === '1'
  } catch {
    return false
  }
}

function addressName(a?: Record<string, any> | null): string {
  if (!a) return ''
  return (a.name || [a.first_name, a.last_name].filter(Boolean).join(' ')).trim()
}

/** Quita `phone` y normaliza claves legacy (address1, zip, province) a las del pedido. */
function toOrderAddress(a?: Record<string, any> | null): Record<string, any> {
  const { phone: _phone, address1, address2, zip, province, first_name, last_name, ...rest } = a ?? {}
  return {
    ...rest,
    name: addressName(a),
    line1: rest.line1 || address1 || '',
    line2: rest.line2 || address2 || '',
    postal_code: rest.postal_code || zip || '',
    state: rest.state || province || '',
    city: rest.city || '',
    country: rest.country || 'MX',
    references: rest.references || '',
  }
}

type FormFields = 'name' | 'line1' | 'line2' | 'postal_code' | 'city' | 'state' | 'references'

const FORM_FIELDS: { key: FormFields; label: string; autoComplete?: string; inputMode?: 'numeric' }[] = [
  { key: 'name', label: 'Nombre de quien recibe', autoComplete: 'name' },
  { key: 'line1', label: 'Calle y número', autoComplete: 'address-line1' },
  { key: 'line2', label: 'Colonia', autoComplete: 'address-line2' },
  { key: 'postal_code', label: 'Código postal', autoComplete: 'postal-code', inputMode: 'numeric' },
  { key: 'city', label: 'Ciudad o alcaldía', autoComplete: 'address-level2' },
  { key: 'state', label: 'Estado', autoComplete: 'address-level1' },
  { key: 'references', label: 'Referencias (opcional)' },
]

export function ConfirmDeliveryCard({
  checkoutToken,
  shippingAddress,
  phone,
  source,
  contactConfirmedAt,
  onSaved,
}: ConfirmDeliveryCardProps) {
  const [currentPhone, setCurrentPhone] = useState<string>(phone ?? '')
  const [address, setAddress] = useState<Record<string, any>>(() => toOrderAddress(shippingAddress))
  const [confirmed, setConfirmed] = useState<boolean>(
    () => !!contactConfirmedAt || readConfirmedFlag(checkoutToken)
  )
  const [justConfirmed, setJustConfirmed] = useState(false)
  const [phoneInput, setPhoneInput] = useState('')
  const [phoneSaved, setPhoneSaved] = useState(false)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState<Record<FormFields, string>>(() => {
    const a = toOrderAddress(shippingAddress)
    return {
      name: a.name, line1: a.line1, line2: a.line2, postal_code: a.postal_code,
      city: a.city, state: a.state, references: a.references,
    }
  })
  const [saving, setSaving] = useState<null | 'phone' | 'confirm' | 'address'>(null)
  const [error, setError] = useState<string | null>(null)
  const [locked, setLocked] = useState(false)

  const phoneMissing = isFakeOrMissingPhone(currentPhone)
  const phoneInputValid = !isFakeOrMissingPhone(phoneInput)

  if (confirmed) {
    return (
      <div
        role="status"
        className="flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-sm font-medium text-foreground"
      >
        <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" aria-hidden />
        <span>{justConfirmed ? '✓ Datos confirmados. ¡Gracias!' : '✓ Datos confirmados'}</span>
      </div>
    )
  }

  if (locked) {
    return (
      <div className="rounded-lg border border-border bg-muted/50 px-4 py-3 text-sm text-foreground">
        {LOCKED_MESSAGE}
      </div>
    )
  }

  const send = async (
    kind: 'phone' | 'confirm' | 'address',
    payload: { phone?: string; shipping_address?: Record<string, any>; confirm: boolean }
  ) => {
    setSaving(kind)
    setError(null)
    try {
      const res = await callEdgeWithStatus<any>('order-update-contact', {
        checkout_token: checkoutToken,
        ...payload,
        source,
      })
      const data = res.data ?? {}

      if (res.status === 409 || data.locked) {
        setLocked(true)
        return
      }
      if (!res.ok || !data.ok) {
        setError(data.message || GENERIC_ERROR)
        return
      }

      const updated: ContactOrderUpdate = data.order ?? {}
      if (updated.contact_phone) setCurrentPhone(updated.contact_phone)
      if (updated.shipping_address) setAddress(toOrderAddress(updated.shipping_address))
      onSaved?.(updated)

      if (payload.confirm) {
        try {
          localStorage.setItem(storageKey(checkoutToken), '1')
        } catch {
          /* storage lleno o bloqueado: no es crítico */
        }
        setJustConfirmed(true)
        setConfirmed(true)
      } else {
        setPhoneSaved(true)
      }
    } catch {
      setError(GENERIC_ERROR)
    } finally {
      setSaving(null)
    }
  }

  const validPhoneForPayload = phoneMissing ? undefined : normalizeMxPhone(currentPhone)

  const handleSavePhone = () => {
    if (!phoneInputValid) return
    send('phone', { phone: normalizeMxPhone(phoneInput), confirm: false })
  }

  const handleConfirm = () => {
    if (phoneMissing) return
    send('confirm', { phone: validPhoneForPayload, confirm: true })
  }

  const handleSaveAddress = (e: FormEvent) => {
    e.preventDefault()
    if (phoneMissing) return
    const { phone: _p, ...base } = address
    send('address', {
      phone: validPhoneForPayload,
      shipping_address: { ...base, ...form, country: base.country || 'MX' },
      confirm: true,
    })
  }

  const name = addressName(address)
  const cityLine = [address.city, address.state].filter(Boolean).join(', ')
  const cpLine = [address.postal_code && `C.P. ${address.postal_code}`, address.country].filter(Boolean).join(' · ')

  return (
    <div className="space-y-4">
      {phoneMissing && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 space-y-3"
        >
          <div className="flex gap-2">
            <AlertTriangle className="h-5 w-5 shrink-0 text-destructive mt-0.5" aria-hidden />
            <p className="text-sm text-foreground">
              <span className="font-semibold text-destructive">Falta tu celular.</span>{' '}
              La paquetería lo necesita para entregarte; sin él tu pedido puede regresarse.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="flex-1">
              <Label htmlFor={`phone-${checkoutToken}`} className="sr-only">
                Celular a 10 dígitos
              </Label>
              <Input
                id={`phone-${checkoutToken}`}
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="Celular a 10 dígitos"
                maxLength={10}
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value.replace(/\D/g, '').slice(0, 10))}
                className="h-11 bg-background text-base"
              />
            </div>
            <Button
              type="button"
              onClick={handleSavePhone}
              disabled={!phoneInputValid || saving !== null}
              className="h-11 w-full sm:w-auto"
            >
              {saving === 'phone' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Guardar celular
            </Button>
          </div>
        </div>
      )}

      {phoneSaved && !phoneMissing && (
        <p className="flex items-center gap-2 text-sm text-foreground">
          <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden />
          Celular guardado. Ahora confirma tu dirección.
        </p>
      )}

      <div className="rounded-lg border border-border bg-card p-4 space-y-4">
        <div className="flex items-start gap-2">
          <MapPin className="h-5 w-5 shrink-0 text-primary mt-0.5" aria-hidden />
          <h3 className="font-heading font-semibold text-base text-foreground">
            ¿Tu dirección de entrega es correcta?
          </h3>
        </div>

        {!editing ? (
          <>
            <div className="text-sm text-muted-foreground space-y-0.5 pl-7">
              {name && <p className="text-foreground">{name}</p>}
              {address.line1 && <p>{address.line1}</p>}
              {address.line2 && <p>Col. {address.line2}</p>}
              {cityLine && <p>{cityLine}</p>}
              {cpLine && <p>{cpLine}</p>}
              {address.references && <p>Referencias: {address.references}</p>}
              {!phoneMissing && <p>Celular: {normalizeMxPhone(currentPhone)}</p>}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                type="button"
                onClick={handleConfirm}
                disabled={phoneMissing || saving !== null}
                className="h-11 w-full sm:flex-1"
              >
                {saving === 'confirm' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Sí, es correcta
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setError(null)
                  setEditing(true)
                }}
                disabled={saving !== null}
                className="h-11 w-full sm:flex-1"
              >
                Corregir dirección
              </Button>
            </div>
            {phoneMissing && (
              <p className="text-xs text-muted-foreground">Primero guarda tu celular para confirmar.</p>
            )}
          </>
        ) : (
          <form onSubmit={handleSaveAddress} className="space-y-3">
            {FORM_FIELDS.map((f) => (
              <div key={f.key} className="space-y-1">
                <Label htmlFor={`${f.key}-${checkoutToken}`} className="text-sm">
                  {f.label}
                </Label>
                <Input
                  id={`${f.key}-${checkoutToken}`}
                  value={form[f.key]}
                  autoComplete={f.autoComplete}
                  inputMode={f.inputMode}
                  required={f.key !== 'references'}
                  maxLength={f.key === 'postal_code' ? 5 : undefined}
                  onChange={(e) => {
                    const v = f.key === 'postal_code' ? e.target.value.replace(/\D/g, '') : e.target.value
                    setForm((prev) => ({ ...prev, [f.key]: v }))
                  }}
                  className="h-11 text-base"
                />
              </div>
            ))}
            <div className="flex flex-col gap-2 pt-1 sm:flex-row">
              <Button
                type="submit"
                disabled={phoneMissing || saving !== null}
                className="h-11 w-full sm:flex-1"
              >
                {saving === 'address' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Guardar dirección
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setEditing(false)}
                disabled={saving !== null}
                className="h-11 w-full sm:flex-1"
              >
                Cancelar
              </Button>
            </div>
            {phoneMissing && (
              <p className="text-xs text-muted-foreground">Primero guarda tu celular para confirmar.</p>
            )}
          </form>
        )}

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}

export default ConfirmDeliveryCard