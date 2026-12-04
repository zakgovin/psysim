# Публикация на gamegestalt.net

Игра работает по адресу `https://gamegestalt.net/psysim/`. Веб-интерфейс и API запускаются одним приложением Node.js. Прогресс игрока сохраняется в его браузере. Отзывы и общая статистика записываются в SQLite в каталоге `~/psysim-data` и сохраняются при обновлении приложения.

## Как читать отзывы

Откройте [страницу обратной связи](https://gamegestalt.net/psysim/feedback/). Логин — `owner`. При первом открытии сервер создаёт файл `feedback-password.txt` в домашней папке аккаунта, внутри `psysim-data`. Посмотрите пароль через **cPanel → File Manager → Home → psysim-data** и сохраните его в браузере. На странице видны отзывы и сообщения о проблемах, начиная с последних. Для сообщений из консультаций можно раскрыть реплики перед отправкой.

## Что один раз настроить владельцу

1. В cPanel откройте **Setup Node.js App → Create Application**. Выберите **Node.js 24.x** (подойдёт также 22.x начиная с 22.13 со встроенным `node:sqlite`) и режим **Production**. Для **Application root** укажите `psysim-app` в домашней папке аккаунта, для **Application URL** выберите домен `gamegestalt.net` и путь `psysim`. **Application startup file** — `app.js`. Нажмите **Create**. Каталог приложения и адрес сайта — два отдельных поля.
2. В **FTP Accounts** создайте отдельную учётную запись. В поле **Directory** укажите уже созданный каталог `/home/ВАШ_ЛОГИН/psysim-app`. Проверьте автоматически подставленное значение перед сохранением. Для адреса FTPS возьмите полное имя сервера Namecheap из сведений об аккаунте. Имя должно совпадать с TLS-сертификатом сервера. Выгрузка использует explicit FTPS, порт 21.
3. В репозитории откройте **Settings → Secrets and variables → Actions → New repository secret**. Добавьте `PSYSIM_FTP_HOST` (имя сервера без протокола и порта), `PSYSIM_FTP_USER` (полный логин из cPanel) и `PSYSIM_FTP_PASSWORD` (пароль выделенной FTP-учётной записи). [Секреты репозитория](https://github.com/zakgovin/psysim/settings/secrets/actions)

## Выгрузка

После настройки запустите **Publish psysim to Namecheap → Run workflow** на ветке `main` или отправьте новое изменение в `main`. GitHub Actions собирает и проверяет игру, загружает новую версию в отдельный каталог, переключает `app.js` и посылает Passenger сигнал перезапуска через `tmp/restart.txt`. Последний шаг проверяет версию главной страницы, игровой скрипт и чтение из базы через публичный API. Содержимое игры передаётся по защищённому соединению. [Запуски публикации](https://github.com/zakgovin/psysim/actions/workflows/psysim-deploy.yml)
