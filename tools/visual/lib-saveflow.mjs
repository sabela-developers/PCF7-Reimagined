/* Flujos del guardado MULTIHUECO para los smokes (ladrillo saveui):
   «Cargar liga» ya no carga directo — abre el selector de huecos
   (.saveui) con la partida viva / «Partida anterior» preseleccionada,
   y el botón Grabar del despacho / «Grabar y salir» abren el mismo
   diálogo en modo grabar. Helpers compartidos para no repetir el
   segundo clic en cada harness. */
export async function cargarLiga(page) {
  await page.locator('[data-ps="load"]').first().click();
  await page.waitForTimeout(700);
  const go = page.locator('.saveui [data-sv="go-load"]');
  if (await go.count()) await go.click();
  await page.waitForTimeout(800);
}

/* trigger = selector del botón que abre saveui en modo grabar
   ('.tool--save', '#modal [data-action="save-exit"]'…). El primer hueco
   libre viene preseleccionado; si el hueco elegido estuviera ocupado,
   «Grabar» abre el mini-modal de sobrescritura — se confirma en «myes». */
export async function grabarEnHueco(page, trigger) {
  await page.locator(trigger).first().click();
  await page.waitForTimeout(700);
  const go = page.locator('.saveui [data-sv="go-save"]');
  if (!(await go.count())) return;
  await go.click();
  await page.waitForTimeout(500);
  if (await page.locator('.saveui [data-sv="myes"]').count()) {
    await page.locator('.saveui [data-sv="myes"]').click();
    await page.waitForTimeout(600);
  }
}
