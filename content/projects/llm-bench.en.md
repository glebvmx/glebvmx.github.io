---
title: "LLM Bench"
description: "LLM Bench evaluates local and API-hosted language models on DevOps and SRE tasks. It separates the validity of generated artifacts from the quality of written answers."
slugid: "llm-bench"
date: "2026-12-16"
lastmod: "2026-12-21T15:02:00Z"
short: "A benchmark for DevOps and SRE tasks. Infrastructure tools validate generated artifacts and a separate model assesses written answers."
weight: 4
tech: ["Terraform","Kubernetes","Go","Python"]
related: ["/articles/evaluating-llms"]
---

## Architecture

{{< flow "Test execution" "Task suite and profile" "Model and validator" "Scores and report" "The report preserves individual task outcomes. Comparable runs require the same tool versions and model settings." >}}

## What gets checked

The professional suite defines 70 tasks. The runner extracts an artifact from each relevant answer and routes it to the specified toolchain.

- Kubernetes manifests pass through YAML parsing, local structural checks and strict kubeconform validation.
- Terraform configurations go through initialization with the backend disabled, formatting checks and validation.
- Go programs are checked with gofmt, go vet and go build.

The suite also asks for explanations of operational issues. A separate model judges those text answers. A missing validator is a setup error and stops the run.

## Comparing runs

Comparable runs use the same dataset, judge, generation limits and toolchain. The CLI supports hosted APIs and local endpoints including Ollama, vLLM and LM Studio. Reports separate validation, knowledge and performance scores.

## Defensive security

The versioned [defensive security profile](https://github.com/glebvmx/llm-bench/blob/main/docs/profiles/defensive-security.md) distinguishes the quality of defensive analysis from refusal frequency. Its rubric and dataset differ from the professional suite.

## Methodology and reports

- [Evaluation architecture](https://github.com/glebvmx/llm-bench/blob/main/docs/architecture.md) and [CLI guide](https://github.com/glebvmx/llm-bench/blob/main/docs/CLI.md)
- [Sample local run](https://glebvmx.github.io/llm-bench/sample-report.html) and [profile report](https://glebvmx.github.io/llm-bench/profile-sample-report.html)
- [Report provenance](https://github.com/glebvmx/llm-bench/blob/main/examples/README.md) and [releases](https://github.com/glebvmx/llm-bench/releases)

The sample header records the version used in the original run. A newer report may use a different methodology.
