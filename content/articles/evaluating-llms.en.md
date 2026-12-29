---
topic: "llm-bench"
seotitle: "Evaluating LLMs on Infrastructure Tasks"
title: "Evaluating LLMs on Real Infrastructure Engineering Tasks"
description: "A Kubernetes manifest can pass schema validation with the wrong replica count. An LLM Bench example shows where automated evaluation ends."
slugid: "evaluating-llms"
date: "2026-09-15T09:00:00Z"
lastmod: "2026-12-29T19:56:54Z"
related: ["/projects/llm-bench","/articles/why-ctx"]
---

I built LLM Bench to find out whether a model can do infrastructure work, not whether it can produce YAML that merely looks right. The example below is where the automated check runs out: a Deployment that passes the schema and the Kubernetes validator, yet has two replicas where the task asked for three.

## One prompt, two plausible mistakes

The [LLM Bench](/projects/llm-bench/) task `k8s_deployment_yaml` asks for a Deployment with three nginx replicas, the image nginx:1.25, the label app=nginx and container port 80. Consider two edits that each change one field. The first uses `replicas: "3"` and the second uses `replicas: 2`.

One supplies a string where Kubernetes expects an integer. The other supplies a valid integer but misses a task requirement. Both examples are hypothetical.

## What the validator can know

The runner extracts the YAML block from the answer. The Go validator runs kubeconform twice in an isolated container. The first pass applies the benchmark’s own schema. For a Deployment, it checks the type of `spec.replicas`, the selector, the pod template labels and the container list. The second pass uses the Kubernetes 1.31.0 schemas in strict mode and rejects unknown fields in the Deployment spec.

The first pass rejects `"3"` because it is a string. Both schemas accept the integer `2`. Only the prompt specifies three replicas, so checking that requirement takes a separate assertion.

## Choosing the right check

A more useful report would separate three results.

1. **Structure.** The artifact parses and conforms to the schema.
2. **Intent.** The object specifies exactly three replicas, the required image, label and port.
3. **Runtime.** A test environment admits the workload and the replicas become ready.

The published validation path covers structure. The other two results require additional checks.

## Where a second model helps

Terraform and Go have their own toolchains. LLM Bench initializes Terraform without its backend and checks formatting and validity. For Go it checks formatting, vetting and compilation. These checks are repeatable within a pinned environment.

For a CrashLoopBackOff task, several diagnostic sequences can be valid. For tasks marked `validator: none` a separate model evaluates the explanation. Changing the judge and candidate together makes a score difference hard to interpret.

## Failure modes in a comparison

A missing tool stops the run because the environment is incomplete. An extraction failure occurs before the validator receives an artifact. Neither case establishes that the submitted YAML violates the schema.

The defensive security profile tracks refusal frequency separately from analysis quality. Comparisons require a consistent profile version.

## A reproducible review

A reproducible review keeps the task file, candidate and judge identifiers, generation limits, tool versions and original response together. Running the check on the stored artifact before generating a fresh answer isolates toolchain changes from variation in generation.

For the second nginx example, a reviewer could record a schema pass, two replicas observed against three expected and runtime behavior untested.

What the example makes clear to me is that “valid” is the easy question. Whether the artifact does what the task asked, and whether it runs, are the questions worth scoring — and a schema check answers neither.

## References

- [Task definitions](https://github.com/glebvmx/llm-bench/blob/9343cf346e210fbf5cca237e531489b51aa0a166/tests.json) and [Kubernetes validator](https://github.com/glebvmx/llm-bench/blob/9343cf346e210fbf5cca237e531489b51aa0a166/internal/bench/validators_kubernetes.go)
- [Scoring architecture](https://github.com/glebvmx/llm-bench/blob/main/docs/architecture.md) and [sample report](https://glebvmx.github.io/llm-bench/sample-report.html)
- [Defensive security profile](https://github.com/glebvmx/llm-bench/blob/main/docs/profiles/defensive-security.md)
