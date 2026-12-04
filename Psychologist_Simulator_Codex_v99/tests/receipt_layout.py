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
    page.goto(f"http://release.localhost:{server.server_port}/")
    page.evaluate("""async () => {
        const {fresh, apply} = await import('./engine.js');
        let game = apply(fresh(), {type:'setup', name:'Тест', gender:'female'});
        game.settings.developer = true; // An existing playtest save opened on the public site.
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
    def check_controls(width, section):
        page.evaluate("document.fonts.ready")
        button = page.get_by_role("button", name="Сообщить о проблеме")
        page.mouse.move(0, 0)
        button.evaluate("el => el.removeAttribute('data-intro')")
        for expanded in (False, True):
            if expanded:
                button.hover()
            balance = page.locator(".balance").bounding_box()
            issue = button.bounding_box()
            assert issue["y"] >= balance["y"] + balance["height"] + 4, (section, width, expanded)
            topbar = page.locator(".topbar").bounding_box()
            assert abs(issue["x"] + issue["width"] - topbar["x"] - topbar["width"]) <= 1, (section, width)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (section, width)
            if expanded and width <= 480 and section == "receipt":
                label = button.locator(".report-label").bounding_box()
                assert label["width"] > 0, width
                assert label["y"] + label["height"] <= page.locator(".receipt").bounding_box()["y"], width

    def nav(selector):
        page.locator(f"nav {selector}:visible").click()

    for width in (320, 390, 768, 1910):
        page.set_viewport_size({"width": width, "height": 650})
        check_controls(width, "receipt")
        for section in ("library", "training", "notebook", "settings"):
            nav("[data-settings]" if section == "settings" else f"[data-view={section}]")
            check_controls(width, section)
            if section == "library":
                page.locator("[data-note]").first.click()
                check_controls(width, "note")
        assert page.locator("#testing-heading,#developer-mode,#progress-heading,#reset-progress").count() == 0
        assert page.locator("#large-text").is_visible()
        page.get_by_role("button", name="Сообщить о проблеме").click()
        assert page.locator("#feedback-title").inner_text() == "Сообщить о проблеме"
        page.locator("[data-feedback-back]").click()
        page.locator("[data-survey]").click()
        assert page.locator("#feedback-title").inner_text() == "Отзыв об игре"
        page.locator("[data-feedback-back]").click()
        nav("[data-view=home]")
    page.locator("[data-receipt]").click()
    for width in (320, 390, 768, 1910):
        page.set_viewport_size({"width": width, "height": 650})
        check_controls(width, "home")
    page.locator("[data-start]").click()
    assert page.get_by_role("button", name="Сообщить о проблеме").is_visible()
    assert page.locator(".balance,.dialogue-reference,.choice-reference").count() == 0
    nav("[data-settings]")
    assert page.locator(".balance,#reset-progress").count() == 0
    page.evaluate("history.replaceState({...history.state,psysim:{...history.state.psysim,page:'reset'}},'')")
    page.reload()
    assert page.locator("#large-text").is_visible() and page.locator(".reset-slider").count() == 0

    # The same build still offers scene replay to developers in the local playtest.
    page.goto(f"http://127.0.0.1:{server.server_port}/")
    page.locator("#name").fill("Локальная проверка")
    page.locator("#setup button[type=submit]").click()
    nav("[data-settings]")
    page.locator("#developer-mode").check()
    page.locator("#reset-progress").click()
    assert page.locator("#reset-target").is_visible()
    browser.close()
    server.shutdown()
