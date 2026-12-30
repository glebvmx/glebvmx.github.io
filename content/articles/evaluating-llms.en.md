---
topic: "llm-bench"
seotitle: "Eight LLMs for DevOps and Gemma on a Tesla V100"
title: "Eight LLMs on DevOps tasks and Gemma 4 26B on a single Tesla V100"
description: "Eight Go programs compiled. Two deadlocked. How LLM Bench checks generated code and what two experiments revealed about Gemma."
slugid: "evaluating-llms"
date: "2026-09-15T09:00:00Z"
lastmod: "2026-12-30T15:43:00Z"
related: ["/projects/llm-bench","/articles/why-ctx"]
---

I asked eight models to write the same Go program. Three workers take the integers 1 through 9 from a channel and send back their squares. The program should print the results in ascending order and exit. Had I stopped at compilation, all eight submissions would have passed.

{{< bench-worker >}}

At runtime, Go reported a deadlock in the programs from gpt-oss-20b and Qwen3 30B A3B. Both had passed static analysis. This is why [LLM Bench](/projects/llm-bench/) runs the binary it builds.

## Where the workers got stuck

In both programs the main goroutine tried to send all nine jobs before it started reading the results. Both channels were unbuffered. A simplified version of the mistake looks like this.

    for n := 1; n <= 9; n++ {
        jobs <- n
    }
    close(jobs)
    for x := range results {
        squares = append(squares, x)
    }

Each of the three workers receives a number, squares it and waits for someone to read from `results`. The main goroutine is trying to hand off the fourth job. No worker can take it. The loop that would drain the results never starts.

One fix is to move the producer into a separate goroutine so the main goroutine can read results immediately. Another goroutine waits for all workers to finish and closes `results`.

Running the program exposed the deadlock. Checking that each of the nine squares appears exactly once, in the right order, would take a separate assertion on the output.

## What the tools check {#choosing-the-right-check}

Of the 70 main tasks, **43 ask for code or configuration**. LLM Bench runs each extracted block in a fresh container with networking disabled, a read-only root filesystem and temporary working storage.

- **15 Go programs.** `gofmt` formats the source, `go vet` checks for suspicious constructs and `go build` produces the binary. It has 15 seconds to run. For quicksort the validator also looks for the sequence `1 2 5 5 6 9` in the output. Most tasks have no output assertion.
- **14 Terraform configurations.** `terraform init -backend=false` uses a local provider mirror. Next come `terraform fmt -check` and `terraform validate`. A style issue alone produces a warning. The check stops before planning or provisioning cloud resources.
- **14 Kubernetes manifests.** Each YAML document goes through two schema checks. Neither requires access to a cluster.

### Why Terraform rejected three subnet definitions

The `terraform_subnet` task asked for an AWS subnet with a variable supplying the VPC ID. All three Qwen models referenced `var.vpc_id` and omitted its declaration. A standalone configuration needs a declaration such as this one.

    variable "vpc_id" {
      type = string
    }

An existing module might have the declaration in another file. Here the submitted configuration was the whole module. In all three cases, `terraform validate` caught the missing variable.

## Two mistakes in one Kubernetes field {#one-prompt-two-plausible-mistakes}

The `k8s_deployment_yaml` task asks for a Deployment with three nginx replicas, the `nginx:1.25` image, the label `app=nginx` and port 80. Two hypothetical edits to a single field illustrate the limit of the check.

- `replicas: "3"` supplies a string. The schema requires an integer.
- `replicas: 2` supplies an integer. The schema accepts it even though the prompt asked for three replicas.

### What the validator can know

The first `kubeconform` pass checks the field type, selector, pod template labels and container list against the LLM Bench requirements. The second applies the strict Kubernetes 1.31.0 schema. Checking the replica count against the prompt takes a separate assertion. Verifying that the pods become ready requires a running cluster.

## The DiskPressure task only one model passed {#where-a-second-model-helps}

The remaining 27 tasks call for written explanations. In one scenario, a Kubernetes node reports `DiskPressure` and the kubelet starts evicting pods. The prompt asks what triggered eviction, how to trace storage use and how to prevent another incident.

For instance, `df -h` can show spare capacity while `df -i` reveals that the filesystem has run out of inodes. That points to directories containing many small files. If the node has run out of bytes, check the size of images, logs and pod ephemeral storage. A useful answer explains how an observation changes the next diagnostic step.

Claude Opus 5.6 graded each answer on a scale of 0 to 10. A grade of 5 passed. DeepSeek V4 Flash 0731 scored 8 on this task. The other seven scored 2 or 3. Those grades describe the explanations. The exercise ended before any node recovery.

## Eight models on the same tasks {#failure-modes-in-a-comparison}

On 30 December 2026 each model completed 70 main tasks and 14 defensive security tasks once, for **672 evaluations**. OpenRouter served the models with a 32,768-token output limit. The judge used TeamoRouter with an 8,192-token limit. Only missing evaluations were retried, with the same settings.

{{< bench-chart "api" >}}

Tool pass rates account for 40% of the main score, the mean written grade for 40% and API generation speed for 20%. A mean of 75 tokens/s earns all 20 speed points. The security profile has a separate result.

DeepSeek passed 69 of 70 main tasks and 13 of 14 security tasks. Both Gemmas passed **66 of 70** main tasks, with a different split. The 31B passed all 43 tool checks and 23 written tasks. The 26B missed one Terraform check and passed 24 written tasks. A 0.04-point gap in a single run gives little reason to pick one over the other.

The [interactive comparison](https://glebvmx.github.io/llm-bench/) breaks down tool results, written grades and response times for all eight models.

## What ran on one Tesla V100 {#v100}

An earlier experiment ran models locally on a single **NVIDIA Tesla V100-SXM2 with 32 GB of memory**. The suite then had 14 tasks and Claude Sonnet 4.6 as judge. These speeds come from the [archived local runs](https://github.com/glebvmx/llm-bench/blob/af2713bb1fc440953b3c86764ae9f8453aec1d02/README.md#example-results).

{{< bench-chart "v100" >}}

Gemma 4 26B A4B in `Q4_K_M` averaged **78.4 tokens/s**. Gemma 4 31B averaged 24.6. On this machine the 26B generated tokens **3.19 times as fast**. Qwen3 30B was the fastest of the five.

The 26B uses a mixture of experts (MoE). [Google's model card](https://gemma.ai/models/gemma-4/model-card/) lists about 3.8 billion active parameters per token. The dense 31B uses nearly all its parameters on each token. The 26B still needs storage for the experts it may use on subsequent tokens. Quantization and the inference engine also affect speed.

## Choosing a model for a local machine {#a-reproducible-review}

This command starts the same Gemma variant in Ollama.

    ollama run gemma4:26b-a4b-it-q4_K_M

Record the engine version, quantization, context length and layer placement across GPU and system memory when comparing runs.

Long conversations also consume memory for the attention keys and values stored in the KV cache. In `llama.cpp`, [a disk cache](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md#prompt-cache-on-disk) can retain prompt states. When a later request shares the same prefix, the engine can read the state from NVMe. The benefit depends on whether reading it beats recomputing it on that machine. The V100 run did not measure this feature separately.

If the weights are too large for the GPU, a smaller quantization or moving some layers to the CPU can help. [Qwen3.6 35B](https://huggingface.co/Qwen/Qwen3.6-35B-A3B) also has downloadable weights. For the much larger [DeepSeek V4 Flash 0731](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash-0731) and [GLM 5.2](https://huggingface.co/zai-org/GLM-5.2), consider a high-memory server or multiple accelerators.

On a single V100, I would start with Gemma 4 26B. It did well on the API tasks and ran quickly on my card. I would then run the tasks that matter in daily work against the exact local quantization. For the worker pool, I would include a check for all nine squares.

## References

- [The 70 tasks](https://github.com/glebvmx/llm-bench/blob/18e9068a01e9addb6406e6ff39d2356b59f9163d/tests.json), [Go program checks](https://github.com/glebvmx/llm-bench/blob/18e9068a01e9addb6406e6ff39d2356b59f9163d/internal/bench/validators.go), [Terraform validation](https://github.com/glebvmx/llm-bench/blob/18e9068a01e9addb6406e6ff39d2356b59f9163d/internal/bench/validators_terraform.go) and [Kubernetes schema checks](https://github.com/glebvmx/llm-bench/blob/18e9068a01e9addb6406e6ff39d2356b59f9163d/internal/bench/validators_kubernetes.go).
- [Run settings](https://github.com/glebvmx/llm-bench/blob/18e9068a01e9addb6406e6ff39d2356b59f9163d/examples/README.md) and [30 December aggregate data](https://glebvmx.github.io/llm-bench/measurements/2026-12-30.json).
- [Local inference guide](https://github.com/glebvmx/llm-bench/blob/main/docs/models.md#local-inference) and [defensive security profile](https://github.com/glebvmx/llm-bench/blob/main/docs/profiles/defensive-security.md).
