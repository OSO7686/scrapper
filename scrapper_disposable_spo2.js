const puppeteer = require('puppeteer');
const fs = require('fs');

const url = 'https://www.cablesandsensors.com/collections/spo2#/filter:ss_spo2:Disposable$2520SpO2$2520Sensors';
const nombreArchivo = 'disposable_spo2_sensors.json';

(async () => {
  console.log('🚀 Iniciando Scraper con clic por número de página...');

  const browser = await puppeteer.launch({ headless: false });
  const page = await browser.newPage();
  
  await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36');
  await page.goto(url, { waitUntil: 'networkidle2' });

  console.log('⏳ Esperando carga inicial...');
  await new Promise(r => setTimeout(r, 12000));

  let todosLosProductos = [];
  let paginaActual = 1;
  const maxPaginas = 15; // seguridad

  while (paginaActual <= maxPaginas) {
    console.log(`📑 Extrayendo página ${paginaActual}...`);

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
    console.log(`📦 Página ${paginaActual}: ${productosActuales.length} | Total: ${todosLosProductos.length}`);

    // Ir a la siguiente página por número
    const siguiente = await page.evaluate((nextPage) => {
      const paginas = Array.from(document.querySelectorAll('.pagination a, .pagination span, a[href*="page="]'));
      const nextBtn = paginas.find(el => {
        const text = el.innerText.trim();
        return text === String(nextPage) || el.getAttribute('aria-label')?.includes(nextPage);
      });

      if (nextBtn) {
        nextBtn.click();
        return true;
      }
      return false;
    }, paginaActual + 1);

    if (!siguiente) {
      console.log('✅ No hay más páginas.');
      break;
    }

    paginaActual++;
    await new Promise(r => setTimeout(r, 5000));
  }

  fs.writeFileSync(nombreArchivo, JSON.stringify(todosLosProductos, null, 2));

  console.log(`\n🎉 ¡TERMINADO! Total productos: ${todosLosProductos.length}`);
  console.log(`📁 Archivo guardado: ${nombreArchivo}`);

  await browser.close();
})();