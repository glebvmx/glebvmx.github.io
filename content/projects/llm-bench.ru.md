---
title: "LLM Bench"
description: "LLM Bench проверяет локальные и доступные по API языковые модели на задачах DevOps и SRE. Корректность кода и качество объяснений оцениваются отдельно."
slugid: "llm-bench"
date: "2026-12-16"
lastmod: "2026-12-16T19:49:49Z"
short: "Оценка языковых моделей на задачах DevOps и SRE. Инструменты проверяют код и конфигурации, отдельная модель оценивает текстовые ответы."
weight: 4
tech: ["Terraform","Kubernetes","Go","Python"]
related: ["/articles/evaluating-llms"]
---

## Что проверяет инструмент

Основной набор содержит 70 задач. Из ответа модели программа извлекает код или конфигурацию и передаёт их указанному валидатору.

- Для Kubernetes проверяются синтаксис YAML и структура объектов, затем запускается kubeconform в строгом режиме.
- Для Terraform выполняются инициализация с отключённым бэкендом, проверка формата и валидация.
- Для Go запускаются gofmt, go vet и go build.

Вопросы по эксплуатации требуют текстовых ответов. Их оценивает отдельная модель. Отсутствие нужного валидатора останавливает запуск.

## Сравнение запусков

Для сопоставимых запусков нужны одинаковые задания, модель-судья, лимиты генерации и версии инструментов. CLI поддерживает внешние API и локальные модели через Ollama, vLLM и LM Studio. В отчёте отдельно видны результаты валидации, оценки знаний и показатели производительности.

## Защитный анализ

[Профиль defensive-security](https://github.com/glebvmx/llm-bench/blob/main/docs/profiles/defensive-security.md) разделяет качество защитного анализа и частоту отказов. У него собственные версии заданий и критерии оценки.

## Методика и отчёты

- [Архитектура оценки](https://github.com/glebvmx/llm-bench/blob/main/docs/architecture.md) и [руководство по CLI](https://github.com/glebvmx/llm-bench/blob/main/docs/CLI.md)
- [Локальный запуск](https://glebvmx.github.io/llm-bench/sample-report.html) и [отчёт по профилю](https://glebvmx.github.io/llm-bench/profile-sample-report.html)
- [Происхождение примеров](https://github.com/glebvmx/llm-bench/blob/main/examples/README.md) и [релизы](https://github.com/glebvmx/llm-bench/releases)

Версия в заголовке примера относится к исходному запуску. Более свежий отчёт может использовать другую методику.
