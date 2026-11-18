const { chromium } = require('./frontend/node_modules/playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto('http://localhost:3000/login');
  await page.waitForTimeout(500);

  // Add the seam blender
  await page.addStyleTag({
    content: `
      .auth-showcase-art::after {
        content: "";
        position: absolute;
        top: 50%;
        left: 0;
        right: 0;
        height: 12px;
        transform: translateY(-50%);
        background: inherit;
        filter: blur(6px);
        pointer-events: none;
        z-index: 1;
      }
    `
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'frontend/.playwright/test-seam-blended.png' });

  console.log('Blend test done');
  await browser.close();
})();
