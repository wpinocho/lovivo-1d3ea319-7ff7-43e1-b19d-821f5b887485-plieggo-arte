import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Package } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EcommerceTemplate } from '@/templates/EcommerceTemplate'
import { ConfirmDeliveryCard, type ContactOrderUpdate } from '@/components/ConfirmDeliveryCard'
import { callEdge } from '@/lib/edge'

interface ConfirmOrder {
  order_number?: string
  checkout_token: string
  shipping_address?: Record<string, any> | null
  contact_phone?: string | null
  contact_confirmed_at?: string | null
}

const SHIPPED_STATUSES = new Set(['shipped', 'delivered', 'fulfilled', 'cancelled', 'canceled', 'refunded'])

const ConfirmDelivery = () => {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const [order, setOrder] = useState<ConfirmOrder | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!token) {
      setLoading(false)
      return
    }
    let cancelled = false

    const load = async () => {
      try {
        const res = await callEdge('order-get', { checkout_token: token })
        if (cancelled) return
        const src = res?.order ?? res
        const status = String(src?.status ?? res?.status ?? '').toLowerCase()
        const hasTracking = !!(src?.tracking_number || src?.tracking_url || res?.tracking_number)

        if (!res || res.error || !src || SHIPPED_STATUSES.has(status) || hasTracking) {
          setOrder(null)
          return
        }

        setOrder({
          order_number: src.order_number ?? res.order_number,
          checkout_token: src.checkout_token ?? res.checkout_token ?? token,
          shipping_address: src.shipping_address ?? res.shipping_address ?? null,
          contact_phone: src.contact_phone ?? res.contact_phone ?? null,
          contact_confirmed_at: src.contact_confirmed_at ?? res.contact_confirmed_at ?? null,
        })
      } catch {
        if (!cancelled) setOrder(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [token])

  const handleSaved = (update: ContactOrderUpdate) => {
    setOrder((prev) =>
      prev
        ? {
            ...prev,
            contact_phone: update.contact_phone ?? prev.contact_phone,
            shipping_address: update.shipping_address ?? prev.shipping_address,
            contact_confirmed_at: update.contact_confirmed_at ?? prev.contact_confirmed_at,
          }
        : prev
    )
  }

  return (
    <EcommerceTemplate pageTitle="Confirma tus datos de entrega" showCart={true}>
      <div className="container mx-auto max-w-lg px-4 py-10">
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary" />
          </div>
        ) : !order ? (
          <div className="space-y-6 py-8 text-center">
            <div className="flex justify-center">
              <div className="rounded-full bg-muted p-5">
                <Package className="h-10 w-10 text-muted-foreground" aria-hidden />
              </div>
            </div>
            <h1 className="font-heading text-xl font-semibold text-foreground">
              Enlace no válido o pedido ya enviado
            </h1>
            <Button asChild variant="outline">
              <Link to="/">Volver a la tienda</Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="space-y-3 text-center">
              <h1 className="font-heading text-2xl font-bold text-foreground">
                Confirma tus datos de entrega
              </h1>
              {order.order_number && (
                <Badge variant="secondary" className="text-sm">
                  Pedido #{order.order_number}
                </Badge>
              )}
            </div>
            <ConfirmDeliveryCard
              checkoutToken={order.checkout_token}
              shippingAddress={order.shipping_address}
              phone={order.contact_phone || order.shipping_address?.phone || ''}
              contactConfirmedAt={order.contact_confirmed_at}
              source="email_link"
              onSaved={handleSaved}
            />
          </div>
        )}
      </div>
    </EcommerceTemplate>
  )
}

export default ConfirmDelivery