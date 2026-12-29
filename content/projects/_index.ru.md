---
title: "Проекты"
description: "Инфраструктура, сетевые операционные системы, системное программирование и формальная верификация. Исходный код, эксперименты, результаты измерений и форки."
slugid: "_index"
date: "2026-12-16"
lastmod: "2026-12-29T15:48:00Z"
---

## Системное программирование {#systems}

**[blood-lz4](https://github.com/glebvmx/blood-lz4)** распаковывает блоки LZ4. В [таблице измерений](https://github.com/glebvmx/blood-lz4/blob/main/results/v0.1.2/matrix/summary.md) можно сравнить реализации на одинаковых данных. [Как на скорость повлияло расстояние в 56 байт](/ru/articles/blood-lz4/).

**[rattle-rnd](https://github.com/glebvmx/rattle-rnd)** использует один буфер для многих блоков. [Доказательства на AnTT](https://github.com/glebvmx/rattle-rnd/blob/main/docs/VERIFICATION.md) показывают, что результат распаковки сохраняется. [Методика измерений](https://github.com/glebvmx/rattle-rnd/blob/main/docs/BENCHMARKS.md) · [Пошаговый разбор декодера](/ru/articles/rattle-strict-lz4/)

В версии 0.1.6 время распаковки блока объёмом 1 МиБ с повторяющимися строками лога сократилось со 156 до 16 микросекунд. [Что показали аппаратные счётчики](/ru/articles/rattle-lz4-forwarding/).

## Формальная верификация {#verification}

**[rattle-acl-engine](https://github.com/glebvmx/rattle-acl-engine)** сравнивает правила доступа для IPv4. Если правило нарушает ограничение, движок показывает пакет, на котором видно расхождение. [Доказательства и контрпримеры](https://github.com/glebvmx/rattle-acl-engine/blob/main/docs/verification.md) · [Эксперименты с масштабированием](https://github.com/glebvmx/rattle-acl-engine/blob/main/docs/scaling.md)

## Резервное копирование и восстановление {#backup}

**[gitlab-restic-drive](https://github.com/glebvmx/gitlab-restic-drive)** сохраняет зашифрованные резервные копии GitLab в Google Drive с помощью Restic и проверяет данные во время передачи. [Документация на русском](https://github.com/glebvmx/gitlab-restic-drive/blob/main/README.ru.md)

## Форки {#forks}

**[Rattle](https://github.com/glebvmx/rattle)** — независимый форк [anthropics/rattle](https://github.com/anthropics/rattle) для исследований языков программирования.

**[ARTEX](https://github.com/glebvmx/artex)** — форк [BaaRai/ARTEX](https://github.com/BaaRai/ARTEX) для исследований в области безопасности. Сообщество BaaRai продолжает разработку проекта `Autumn-27/ARTEX`.
