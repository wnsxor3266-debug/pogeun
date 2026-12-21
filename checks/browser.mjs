import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {preview} from 'vite'
const server=await preview({preview:{host:'127.0.0.1',port:4173,strictPort:true}})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true})
try {
  for(const width of [360,390,1366]){
    const page=await browser.newPage({viewport:{width,height:820}})
    page.setDefaultTimeout(7000)
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    await page.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:4173/') ? route.continue():route.abort())
    await page.goto('http://127.0.0.1:4173/#log')
    const lab=page.locator('.night-lab')
    await lab.waitFor()
    await lab.getByText('베타 피드백',{exact:true}).click()
    await lab.getByLabel(/사용 횟수 기록/).check()
    await lab.getByText(/주간 리포트/).click()
    await lab.getByText(/개인별 추천/).waitFor()
    await lab.getByText('기상 시간 맞추기',{exact:true}).click()
    await lab.locator('input[type=time]').fill('07:12')
    await lab.getByText('확인음 듣고 시작',{exact:true}).click()
    await lab.getByText(/예정/).waitFor()
    await lab.getByText(/예약 해제/).click()
    await lab.getByText('침실 자동화',{exact:true}).click()
    const download=page.waitForEvent('download')
    await lab.getByText('자동화 설정 파일 받기',{exact:true}).click()
    assert.equal((await download).suggestedFilename(),'pogeun-bedroom.yaml')
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
    const metrics=await page.evaluate(()=>JSON.parse(localStorage.getItem('pogeun.beta.counts.1')))
    assert.equal(metrics.report,1)
    assert.equal(metrics.alarm,1)
    await lab.getByLabel(/사용 횟수 기록/).uncheck()
    assert.equal(await page.evaluate(()=>localStorage.getItem('pogeun.beta.counts.1')),null)
    assert.deepEqual(errors,[])
    console.log('Browser passed',width)
    await page.close()
  }
} finally {await browser.close();server.httpServer.close()}
