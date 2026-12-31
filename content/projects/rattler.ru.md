---
title: "Rattler Lang"
seotitle: "Rattler Lang и формальная верификация"
description: "Rattler — независимый форк языка Rattle. Исследования охватывают проверку обработки пакетов и декодеров LZ4 в AnTT. Сетевые библиотеки планируется использовать в Rattler NOS."
short: "Системное программирование, проверка обработки пакетов в AnTT и планы интеграции с Rattler NOS."
slugid: "rattler"
weight: -1
date: "2026-12-31"
lastmod: "2026-12-31T18:03:27Z"
tech: ["Системное программирование", "AnTT", "Lean 4"]
related: ["/articles/rattle-decode-into", "/articles/rattle-strict-lz4", "/articles/rattle-lz4-forwarding", "/articles/blood-lz4"]
---

## От контракта к доказательству {#contracts}

На какие порты должен попасть кадр Ethernet? Тест проверяет одну конфигурацию коммутатора. Контракт может требовать, чтобы мост передавал по одной копии на каждый разрешённый порт при любой конфигурации, которая удовлетворяет предусловиям.

Компания Anthropic разработала [Rattle](https://github.com/anthropics/rattle), компилятор, стандартную библиотеку и систему доказательств AnTT. Глеб Орлиогло поддерживает [форк Rattler](https://github.com/glebvmx/rattler/blob/870cd5bbcc6445da06e9d449a4e2fb3d9618dbf6/UPSTREAM.md). В нём сохранены исходные инструменты и добавлены процедуры восстановления, проверки совместимости и эксперименты.

Зависимые типы AnTT позволяют ссылаться в спецификации на значения, например на длину буфера. Вызывающий код обязан выполнить предусловие `requires`. Постусловие `ensures` описывает результат после возврата. Компилятор формирует обязательства по промежуточному представлению программы, а AnTT проверяет доказательства. Перевод исходного кода в это представление остаётся [частью доверенной базы](https://github.com/glebvmx/rattler/blob/870cd5bbcc6445da06e9d449a4e2fb3d9618dbf6/VERIFICATION.md).

## Проекты на Rattler — формальная верификация {#verification}

В шести исследованиях реализации используется [сохранённый компилятор Anthropic (контрольная сборка A)](https://github.com/glebvmx/rattler/blob/870cd5bbcc6445da06e9d449a4e2fb3d9618dbf6/docs/ECOSYSTEM.md#built-with-rattler). В проекте с Lean сопоставлены два независимых доказательства. Статус относится к указанному свойству на закреплённой ревизии. Числа соответствуют именованным пунктам в отчётах. Прочерк означает, что релиза пока нет.

{{< verification >}}

## Планы интеграции с Rattler NOS {#hop-nos}

**Experimental.** [Адаптер ARP](https://github.com/glebvmx/rattler-arp/blob/f00cf0a32f7324e5e030bff1f61a915fbd56cf78/CORE.md) читает записанные события и сравнивает предлагаемые действия с эталоном. Он не отправляет кадры и не меняет таблицу соседей.

Для Rattler NOS планируется сначала воспроизвести те же события на изолированном стенде и сравнить решения о разрешении адресов. Интеграцию с работающим маршрутизатором ещё предстоит проверить.

## На сайте языка {#reading}

- [Что такое Rattler Lang?](https://glebvmx.github.io/rattler/ru/articles/what-is-rattler-lang/)
- [Rattler, Rattle и Rust — устройство языка и проверка программ](https://glebvmx.github.io/rattler/ru/articles/rattler-rattle-rust/)
- [Как Rattler проверяет программы с помощью AnTT](https://glebvmx.github.io/rattler/ru/articles/rattler-antt/)

В статьях о LZ4 сохранено название Rattle. Эксперименты проводились на исходном языке Anthropic.
