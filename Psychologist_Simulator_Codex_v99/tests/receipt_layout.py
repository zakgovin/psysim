"""Run python3 tests/receipt_layout.py after npm run build. Requires Playwright and Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright


class StaticFiles(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


client = Path(__file__).resolve().parents[1] / "dist" / "client"
with ThreadingHTTPServer(("127.0.0.1", 0), partial(StaticFiles, directory=client)) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=which("chromium") or which("google-chrome"))
    page = browser.new_page(reduced_motion="reduce")
    page.route("**/api/**", lambda route: route.fulfill(json={}))
    page.goto(f"http://127.0.0.1:{server.server_port}/")
    page.evaluate("""async () => {
        const {fresh, apply} = await import('./engine.js');
        let game = apply(fresh(), {type:'setup', name:'Тест', gender:'female'});
        game.tutorial.stage = 'done';
        game = apply(game, {type:'start'});
        while (game.active) {
            const a = game.active;
            game = apply(game, a.phase === 'choice' ? {type:'choose', id:a.options[0]} : {type:'next'});
        }
        localStorage.setItem('cabinet.prototype.save.v4', JSON.stringify(game));
    }""")
    page.reload()
    page.locator(".receipt").wait_for()
    button = page.get_by_role("button", name="Сообщить о проблеме")
    for width in (320, 390, 768, 1910):
        page.set_viewport_size({"width": width, "height": 650})
        page.mouse.move(0, 0)
        button.evaluate("el => el.removeAttribute('data-intro')")
        for expanded in (False, True):
            if expanded:
                button.hover()
            balance = page.locator(".balance").bounding_box()
            issue = button.bounding_box()
            assert issue["y"] >= balance["y"] + balance["height"] + 4, (width, expanded)
            assert abs(issue["x"] + issue["width"] - balance["x"] - balance["width"]) <= 1, (width, expanded)
            if expanded and width <= 480:
                label = button.locator(".report-label").bounding_box()
                assert label["width"] > 0, width
                assert label["y"] + label["height"] <= page.locator(".receipt").bounding_box()["y"], width
    browser.close()
    server.shutdown()
