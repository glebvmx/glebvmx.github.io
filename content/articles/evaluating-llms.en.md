---
seotitle: "Evaluating LLMs on Infrastructure Tasks"
title: "Evaluating LLMs on Real Infrastructure Engineering Tasks"
description: "What a passing Kubernetes manifest tells you about a model, what it leaves open and how to compare runs without losing the evidence."
slugid: "evaluating-llms"
date: "2026-12-16"
lastmod: "2026-12-16"
related: ["/projects/llm-bench","/articles/why-ctx"]
---

## One prompt, two plausible mistakes

The LLM Bench task `k8s_deployment_yaml` asks for a Deployment with three nginx replicas, a particular image, labels and a container port. Imagine two otherwise identical submissions. One contains `replicas: "3"`. The other contains `replicas: 2`.

The first gives a string where Kubernetes expects an integer. The second gives a valid integer but misses a user requirement. These are illustrative edits to the task, not recorded model outputs. The distinction matters whenever a report describes an artifact as valid.

## What the validator can know

The suite assigns a validator to each task. The runner extracts a code block and the Kubernetes validator parses the YAML. Its local Deployment check inspects the type of `spec.replicas`, the selector, template labels and container list. It rejects unknown fields in the Deployment spec. Strict kubeconform validation checks the schema.

The string fails the type check. The integer two can satisfy the schema. The generic validator has no argument telling it that this particular prompt asked for three. I would add a separate assertion for that requirement in a task-specific review.

## Choosing the right check

For a review of this task I would keep three results side by side.

1. **Structure.** Could the tool parse the artifact and validate it against the schema?
2. **Intent.** Does the parsed object request exactly three replicas, the expected image, label and port?
3. **Runtime.** Can a test environment admit the workload and make its replicas ready?

The published validation path covers the first question. The latter two are additional review steps. Combining the three into one unconditional pass would hide a useful failure signal.

## Where a second model helps

Terraform and Go have their own toolchains. LLM Bench initializes Terraform without its backend and checks formatting and validity. For Go it checks formatting, vetting and compilation. These checks are repeatable within a pinned environment.

An explanation of a restart loop is different. A good answer may propose several valid diagnostic sequences. For tasks marked `validator: none` a separate model evaluates the text. Fix the judge across a comparison and record its identity. Changing the judge and candidate together makes a score difference hard to interpret.

## Failure modes in a comparison

Missing tools stop a run. Treat that as an environment failure. Keep extraction errors separate from schema errors when reviewing responses. Check the report's run version, too. The public local sample was rendered from stored results and its header follows the original run.

The defensive security profile adds another distinction. A refusal and an attempted answer with weak reasoning require different follow-up. Inspect refusal frequency and analysis quality separately within the same profile version.

## A reproducible review

Keep the task file, candidate and judge identifiers, generation limits, toolchain versions and original response together. Start with one failing task and rerun the same check on the stored artifact before requesting a new answer. That isolates changes in the toolchain from variation in generation.

For the nginx example, I would put the expected and observed replica counts beside the schema verdict. That small addition lets an engineer see exactly what still needs review.

## References

- [Task definitions](https://github.com/glebvmx/llm-bench/blob/main/tests.json) and [Kubernetes validator](https://github.com/glebvmx/llm-bench/blob/main/benchmark/validators/kubernetes.py)
- [Scoring architecture](https://github.com/glebvmx/llm-bench/blob/main/docs/architecture.md) and [sample report](https://glebvmx.github.io/llm-bench/sample-report.html)
- [Defensive security profile](https://github.com/glebvmx/llm-bench/blob/main/docs/profiles/defensive-security.md)
