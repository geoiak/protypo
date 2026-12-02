import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2)
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        await pg.goto('http://localhost:8765/')
        await pg.fill('#nm','Νίκος'); await pg.click('text=Πάμε!')
        await pg.screenshot(path='/tmp/s1_home.png')
        await pg.click('.hero'); await pg.screenshot(path='/tmp/s2_theory.png', full_page=True)
        await pg.click('button:has-text("Κατάλαβα")'); await pg.click('#o0'); await pg.wait_for_timeout(400)
        await pg.screenshot(path='/tmp/s3_answer.png', full_page=True)
        for i in range(80):
            if await pg.locator('button:has-text("Κατάλαβα")').count(): await pg.click('button:has-text("Κατάλαβα")')
            if await pg.locator('#o1').count() and not await pg.locator('.sol').count(): await pg.click('#o1')
            if await pg.locator('button:has-text("Επόμενη")').count(): await pg.click('button:has-text("Επόμενη")')
            if await pg.locator('button:text-is("Τέλος")').count(): break
        await pg.screenshot(path='/tmp/s4_done.png', full_page=True)
        await pg.click('button:text-is("Τέλος")'); await pg.click('text=Πρόοδος'); await pg.screenshot(path='/tmp/s5_prog.png', full_page=True)
        await pg.click('.ghost'); await pg.click('text=Θέματα 2026'); await pg.click('#o0'); await pg.wait_for_timeout(400)
        await pg.screenshot(path='/tmp/s6_diag.png')
        print('ERRORS:', errs)
        await b.close()
asyncio.run(main())
