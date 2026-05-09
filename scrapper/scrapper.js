const puppeteer = require('puppeteer');
const fs = require('fs');

const url = 'https://www.cablesandsensors.com/collections/direct-connect-spo2-sensors';
const nombreArchivo = 'direct_connect_spo2_sensors.json';

(async () => {
  console.log('🚀 Iniciando Scraper FORZADO para DIRECT-CONNECT (22 páginas)...');

  const browser = await puppeteer.launch({ headless: false });
  const page = await browser.newPage();
  
  await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36');
  await page.goto(url, { waitUntil: 'networkidle2' });

  console.log('⏳ Esperando carga inicial...');
  await new Promise(r => setTimeout(r, 12000));

  let todosLosProductos = [];
  let pagina = 1;
  const totalPaginasEsperadas = 22;

  while (pagina <= totalPaginasEsperadas) {
    console.log(`📑 Extrayendo página ${pagina}...`);

    const productosActuales = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('a[href*="/products/"]')).map(link => {
        const card = link.closest('div') || link.parentElement.parentElement || link;

        const nombre = card.querySelector('h3, h4, .title, .product-title, a')?.innerText.trim() || '';
        const precio = card.querySelector('.price, .money')?.innerText.trim() || 'N/A';
        
        let sku = 'N/A';
        const skuEl = card.querySelector('.sku, .variant-sku, .model');
        if (skuEl) sku = skuEl.innerText.trim();
        else {
          const match = card.innerText.match(/S\d{3,4}-\w+/i);
          if (match) sku = match[0];
        }

        const imagen = card.querySelector('img')?.src || '';

        if (nombre.length > 10) {
          return {
            nombre: nombre.replace(/\n/g, ' ').trim(),
            precio,
            sku,
            imagen_url: imagen.startsWith('//') ? 'https:' + imagen : imagen,
            url: link.href
          };
        }
        return null;
      }).filter(Boolean);
    });

    todosLosProductos = [...todosLosProductos, ...productosActuales];
    console.log(`📦 Página ${pagina}: ${productosActuales.length} | Total acumulado: ${todosLosProductos.length}`);

    // === FORZAR SIGUIENTE PÁGINA ===
    if (pagina >= totalPaginasEsperadas) break;

    const siguiente = await page.evaluate((next) => {
      const btn = document.querySelector(`a[href*="page=${next}"], a[aria-label*="Page ${next}"]`);
      if (btn) {
        btn.click();
        return true;
      }
      // Buscar cualquier botón "Next"
      const nextBtn = document.querySelector('a[aria-label*="Next"], a[rel="next"], .pagination a:last-child');
      if (nextBtn) {
        nextBtn.click();
        return true;
      }
      return false;
    }, pagina + 1);

    if (!siguiente) {
      console.log('⚠️ No se pudo ir a la página siguiente.');
      break;
    }

    pagina++;
    await new Promise(r => setTimeout(r, 6000)); // Espera más larga
  }

  fs.writeFileSync(nombreArchivo, JSON.stringify(todosLosProductos, null, 2));

  console.log(`\n🎉 ¡TERMINADO! Total productos: ${todosLosProductos.length}`);
  console.log(`📁 Archivo guardado: ${nombreArchivo}`);

  await browser.close();
})();