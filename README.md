# Harmonyx Drive 0.3.1

Тестовая версия навигатора для Android 8+ и интерактивный прототип для Windows.

- [Установить тестовый APK](downloads/Harmonyx-Drive-0.3.1.apk)
- [Открыть демо Windows](downloads/Harmonyx-Drive-0.3.1.exe)
- [Инструкция и ограничения](Drive-Guide.txt)
- [Контрольные суммы SHA-256](downloads/SHA256SUMS.txt)

## Что изменилось в 0.3.1

«Пуск» закреплён на основном экране и становится активным после расчёта маршрута. Кнопка «К машине» возвращает карту к GPS-маркеру без смены масштаба. Значки управления картой справа стали контрастнее.

[Предыдущая версия 0.3](https://github.com/hasanmahmudov1978-ctrl/Harmonyx-Drive/tree/v0.3)

## Прототип Windows

![Выбор маршрута](screenshots/Drive03.png)
![Поездка](screenshots/Driving03.png)

В демонстрации используются условные данные. На телефоне и в автомобиле Android-сборка ещё не проверена. Офлайн-карты открываются из региональных файлов Mapsforge. Расчёт нового маршрута требует сети. Android Auto поддерживает экспериментальный список мест. Ключи сторонних сервисов и ключ подписи в репозиторий не входят.

## Сборка

Для Android нужны JDK 17, Gradle 8.9, Android SDK Platform 35 и Build Tools 34.0.0. Укажите путь к SDK через ANDROID_HOME. Из корня проекта выполните

    gradle assembleDebug

Результат появится в build/outputs/apk/debug. Сборка на другом компьютере может иметь другую подпись.

Для демо Windows используется компилятор .NET Framework из PowerShell

    & "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /target:winexe /codepage:65001 /out:Drive.exe Preview03.cs

## Проверка с Node.js

    node test.js
    node smoke.cjs

Проверки используют тестовые данные. Встроенная библиотека Leaflet распространяется по [лицензии BSD](src/main/assets/LICENSE.txt).
