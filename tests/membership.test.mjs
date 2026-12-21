import assert from 'node:assert/strict'
import {test} from 'node:test'
import {onRequestPost} from '../functions/api/membership.js'

test('billing sandbox verifies owner, retrieves access from provider and disallows repeat checkout',async t=>{
  const env={BETA_ORIGIN:'https://beta.example.invalid',VITE_SUPABASE_URL:'https://test.supabase.co',
    VITE_SUPABASE_PUBLISHABLE_KEY:'public-test',STRIPE_TEST_KEY:'sk_test_fake',STRIPE_TEST_PRICE:'price_123'}
  const id='11111111-1111-1111-1111-111111111111'
  let customer=null, subscribed=false, valid=true, sessions=0
  const request=(action,origin=env.BETA_ORIGIN)=>onRequestPost({env,request:new Request(env.BETA_ORIGIN+'/api/membership',{
    method:'POST',headers:{origin,authorization:'Bearer fake','content-type':'application/json'},
    body:JSON.stringify({action,price:'price_override',customer:'evil'})})})
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    const path=new URL(url).pathname
    if(path==='/auth/v1/user')return Response.json({id,email_confirmed_at:'verified'},{status:valid?200:401})
    assert.equal(new URL(url).hostname,'api.stripe.com')
    assert.equal(options.headers.Authorization,'Bearer sk_test_fake')
    if(path==='/v1/customers/search')return Response.json({data:customer?[customer]:[]})
    if(path==='/v1/customers'){
      assert.equal(options.body.get('metadata[pogeun_user]'),id)
      customer={id:'cus_123',livemode:false,metadata:{pogeun_user:id}}
      return Response.json(customer)
    }
    if(path==='/v1/subscriptions')return Response.json({data:subscribed?[{status:'active',items:{data:[{price:{id:'price_123'}}]}}]:[]})
    if(path==='/v1/checkout/sessions'&&options.method==='GET')return Response.json({data:[]})
    assert.equal(options.body.get('customer'),'cus_123')
    if(path==='/v1/checkout/sessions'){
      assert.equal(options.body.get('line_items[0][price]'),'price_123')
      assert.ok(options.headers['Idempotency-Key'])
      sessions++
      return Response.json({url:'https://checkout.stripe.com/test'})
    }
    if(path==='/v1/billing_portal/sessions')return Response.json({url:'https://billing.stripe.com/test'})
    throw Error('unexpected request')
  })
  assert.equal((await request('checkout','https://other.invalid')).status,403)
  valid=false
  assert.equal((await request('status')).status,401)
  valid=true
  assert.deepEqual(await (await request('status')).json(),{active:false,managed:false})
  assert.equal((await request('checkout')).status,200)
  subscribed=true
  assert.equal((await request('checkout')).status,409)
  assert.equal(sessions,1)
  assert.deepEqual(await (await request('status')).json(),{active:true,managed:true})
  assert.equal((await request('portal')).status,200)
  customer.metadata.pogeun_user='wrong'
  assert.equal((await request('status')).status,403)
})
