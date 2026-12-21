// Cloudflare Pages, sandbox only. No live charges or client-provided prices.
// A fresh provider read, never a success URL, determines membership.
export function activeSubscription(list, price) {
  return list.find(s => ['active','trialing','past_due','unpaid','incomplete','paused'].includes(s.status)
    && s.items?.data?.some(item=>item.price?.id===price))
}

export async function onRequestPost({request,env}) {
  const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
  const {STRIPE_TEST_KEY:key, STRIPE_TEST_PRICE:price, VITE_SUPABASE_URL:url,
    VITE_SUPABASE_PUBLISHABLE_KEY:publicKey, BETA_ORIGIN:origin}=env
  if (!key?.startsWith('sk_test_') || !/^price_[a-zA-Z0-9]+$/.test(price||'')
    || !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url||'') || !publicKey || !origin)
    return reply({error:'disabled'},503)
  if (new URL(request.url).origin!==origin || request.headers.get('origin')!==origin ||
    !request.headers.get('content-type')?.startsWith('application/json')) return reply({},403)
  const authorization=request.headers.get('authorization')
  if (!authorization?.startsWith('Bearer ')) return reply({},401)
  async function call(path,values,idempotency) {
    const headers={Authorization:'Bearer '+key}
    if (idempotency) headers['Idempotency-Key']=idempotency
    const result=await fetch('https://api.stripe.com/v1/'+path,{
      method:values?'POST':'GET', headers,redirect:'error',signal:AbortSignal.timeout(8000),
      body:values ? new URLSearchParams(values) : undefined,
    })
    if (!result.ok) throw Error('provider')
    return result.json()
  }
  try {
    const {action}=await request.json()
    if (!['status','checkout','portal'].includes(action)) return reply({},400)
    const auth=await fetch(url+'/auth/v1/user',{headers:{authorization,apikey:publicKey},
      redirect:'error',signal:AbortSignal.timeout(8000)})
    if (!auth.ok) return reply({},401)
    const user=await auth.json()
    if (!user.email_confirmed_at || !/^[0-9a-f-]{36}$/.test(user.id)) return reply({},403)
    const id=user.id
    const query=encodeURIComponent("metadata['pogeun_user']:'"+id+"'")
    const found=await call('customers/search?query='+query)
    if (found.has_more || found.data.length>1) return reply({},409)
    let customer=found.data[0]
    if (!customer && action==='checkout') {
      customer=await call('customers',{'metadata[pogeun_user]':id},'pg-user-'+id)
    }
    if (!customer) return action==='status'?reply({active:false,managed:false}):reply({},409)
    if (customer.metadata?.pogeun_user!==id || customer.livemode!==false) return reply({},403)
    const subs=await call('subscriptions?status=all&limit=100&customer='+encodeURIComponent(customer.id))
    if (subs.has_more) return reply({},409)
    const sub=activeSubscription(subs.data,price)
    const back=origin+'/#account'
    if (action==='status') return reply({active:['active','trialing'].includes(sub?.status),managed:!!sub})
    if (action==='portal') {
      const portal=await call('billing_portal/sessions',{customer:customer.id,return_url:back})
      return reply({url:portal.url})
    }
    if (sub) return reply({},409)
    const open=await call('checkout/sessions?status=open&customer='+encodeURIComponent(customer.id))
    const pending=open.data.find(s=>s.client_reference_id===id && s.metadata?.pogeun_price===price)
    if (pending) return reply({url:pending.url})
    if (open.data.length) return reply({},409)
    const checkout=await call('checkout/sessions',{mode:'subscription',customer:customer.id,
      'line_items[0][price]':price,'line_items[0][quantity]':'1','metadata[pogeun_price]':price,
      client_reference_id:id,success_url:back,cancel_url:back},
      'pg-checkout-'+id+'-'+price+'-'+Math.floor(Date.now()/600000))
    return reply({url:checkout.url})
  } catch { return reply({error:'unavailable'},502) }
}
