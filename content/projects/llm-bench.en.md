---
title: "LLM Bench"
description: "LLM Bench runs Go programs and checks Kubernetes manifests and Terraform configurations. Eight models completed 70 DevOps tasks and 14 security tasks."
slugid: "llm-bench"
date: "2026-12-16"
lastmod: "2026-12-30T15:20:00Z"
short: "Eight models tackle DevOps tasks. LLM Bench builds and runs Go programs and checks Terraform configurations and Kubernetes manifests."
weight: 4
tech: ["Go","Terraform","Kubernetes"]
related: ["/articles/evaluating-llms"]
---

## What gets checked

All eight solutions to the worker pool task compiled. Two deadlocked at runtime. The [experiment walkthrough](/articles/evaluating-llms/) explains how the bug arose and which check exposed it.

The main suite has 70 tasks. For 43 of them, LLM Bench extracts code or configuration and checks each block in a fresh container with networking disabled.

- **15 Go programs** go through `gofmt`, static analysis with `go vet` and compilation with `go build`. Each binary has 15 seconds to run.
- **14 Kubernetes manifests** go through `kubeconform` against the benchmark’s structural requirements and the strict Kubernetes 1.31.0 schemas. No cluster is required.
- **14 Terraform configurations** go through `init` with the backend disabled, a formatting check and `validate`. No cloud resources are created.

The other 27 tasks call for explanations, such as how to diagnose a container restart loop. A separate model grades these answers. A missing validator stops the run.

## Comparing runs

The [eight-model comparison](https://glebvmx.github.io/llm-bench/) on 30 December 2026 used OpenRouter with the same judge and output limit for all models. The main score combines tool checks (40%), written grades (40%) and API speed (20%).

For local comparisons the CLI supports Ollama, vLLM and LM Studio. The [earlier Tesla V100 experiment](/articles/evaluating-llms/#v100) measured speed on a different set of 14 tasks.

## Defensive security

The versioned [defensive security profile](https://github.com/glebvmx/llm-bench/blob/main/docs/profiles/defensive-security.md) distinguishes the quality of defensive analysis from refusal frequency. Its rubric and dataset differ from the professional suite.

## Methodology and reports

- [Evaluation architecture](https://github.com/glebvmx/llm-bench/blob/main/docs/architecture.md) and [CLI guide](https://github.com/glebvmx/llm-bench/blob/main/docs/CLI.md)
- [Sample local run](https://glebvmx.github.io/llm-bench/sample-report.html) and [profile report](https://glebvmx.github.io/llm-bench/profile-sample-report.html)
- [Report provenance](https://github.com/glebvmx/llm-bench/blob/main/examples/README.md) and [releases](https://github.com/glebvmx/llm-bench/releases)

The sample header records the version used in the original run. A newer report may use a different methodology.
