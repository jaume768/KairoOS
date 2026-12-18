from playwright.sync_api import sync_playwright
from pathlib import Path
import re
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 for width in [1400,390]:
  p=b.new_page(viewport={'width':width,'height':930})
  p.set_default_timeout(6000)
  p.on('pageerror',lambda e: print(str(e)[:250]))
  p.goto('http://localhost:3210')
  p.locator('[name=password]').fill(Path('private/acceso.txt').read_text().splitlines()[-1])
  p.get_by_text('Entrar',exact=True).click()
  p.get_by_text('Resumen de tienda').wait_for()
  p.wait_for_timeout(650)
  p.screenshot(path='/tmp/kairo'+str(width)+'.png')
  print(width,p.locator('body').inner_text()[:460],flush=True)
  def go(s):
   if width==390:p.locator('header .mobile').click()
   p.locator('nav').get_by_text(s,exact=True).click()
   assert p.evaluate('document.documentElement.scrollWidth <= innerWidth'),s
  go('Productos')
  assert p.locator('.product').count()==15
  p.locator('.product').first.click()
  assert p.locator('.variants div').count()==95
  go('Rentabilidad')
  go('Asistente')
  p.get_by_text('¿Qué stock tengo?',exact=True).click()
  print(p.locator('.answer').inner_text())
  go('Ajustes')
  go('Pedidos')
  if width==390:p.locator('header .mobile').click()
  p.locator('.out').click()
  p.get_by_text('Entrar',exact=True).wait_for()
 b.close()
