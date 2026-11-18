const { chromium } = require('./frontend/node_modules/playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('http://localhost:3000/login', { waitUntil: 'networkidle' });

  const tests = [
    { w: 1440, h: 900 },
    { w: 1440, h: 860 },
    { w: 1440, h: 851 },
    { w: 1440, h: 849 },
    { w: 1440, h: 840 },
    { w: 1200, h: 750 }
  ];

  for (const t of tests) {
    await page.setViewportSize({ width: t.w, height: t.h });
    await page.waitForTimeout(50);
    const scrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    const clientHeight = await page.evaluate(() => document.documentElement.clientHeight);
    const formBox = await page.locator('.auth-content').boundingBox();
    console.log(`Viewport ${t.w}x${t.h}: scroll=${scrollHeight}, client=${clientHeight}, formTop=${formBox ? Math.round(formBox.y) : null}`);
  }

  await browser.close();
})();
