# Glossary

Use this reference when:

- You need a quick definition of a Swift Concurrency term.
- You encounter unfamiliar terminology in other reference files.

Skip this file if:

- You need implementation patterns, not definitions. Use the relevant reference file instead.

## Contents

- [Actor isolation](#actor-isolation)
- [Global actor](#global-actor)
- [Default actor isolation](#default-actor-isolation)
- [Strict concurrency checking](#strict-concurrency-checking)
- [Sendable](#sendable)
- [@Sendable](#sendable)
- [Suspension point](#suspension-point)
- [Reentrancy (actors)](#reentrancy-actors)
- [nonisolated](#nonisolated)
- [nonisolated(nonsending) (Swift 6.2+ behavior)](#nonisolatednonsending-swift-62-behavior)
- [@concurrent (Swift 6.2+ behavior)](#concurrent-swift-62-behavior)
- [@preconcurrency](#preconcurrency)
- [Region-based isolation / sending](#region-based-isolation-sending)
- [AsyncSequence](#asyncsequence)
- [AsyncStream](#asyncstream)
- [Continuation](#continuation)
- [Task Local](#task-local)
- [Cooperative thread pool](#cooperative-thread-pool)
- [Executor](#executor)
- [Structured concurrency](#structured-concurrency)
- [Isolation domain](#isolation-domain)
- [Task priority](#task-priority)
- [Cancellation](#cancellation)
- [Debounce](#debounce)
- [Throttle](#throttle)
- [Merge (AsyncAlgorithms)](#merge-asyncalgorithms)
- [CombineLatest (AsyncAlgorithms)](#combinelatest-asyncalgorithms)
- [Zip (AsyncAlgorithms)](#zip-asyncalgorithms)
- [AsyncChannel](#asyncchannel)
- [AsyncThrowingChannel](#asyncthrowingchannel)
- [AsyncTimerSequence](#asynctimersequence)

## Actor isolation

The compiler enforces this rule: code can access actor-isolated state only from the executor of that actor. Cross-actor access requires `await`.

## Global actor

A global actor is a shared isolation domain applied through attributes such as `@MainActor` or a custom `@globalActor`. Types and functions isolated to the same global actor interact without crossing isolation boundaries.

## Default actor isolation

Default actor isolation is a module or target setting that changes the default isolation of declarations. App targets often choose `@MainActor` as the default to reduce migration noise, which changes behavior and diagnostics.

## Strict concurrency checking

Strict concurrency checking defines compiler enforcement levels (`minimal`, `targeted`, `complete`) for `Sendable` and isolation diagnostics. Raising the level reveals more issues, so migrate incrementally to avoid a large cascade of errors.

## Sendable

`Sendable` is a marker protocol that indicates a type is safe to transfer across isolation boundaries. The compiler verifies stored properties and captured values for thread safety.

## @Sendable

`@Sendable` is an annotation for function types and closures that execute concurrently. It tightens capture rules so captured values must be `Sendable` or safely transferred.

## Suspension point

A suspension point is an `await` site where a task can suspend and later resume. After a suspension point, assume other work ran and actor state may have changed due to reentrancy.

## Reentrancy (actors)

While an actor suspends at an `await`, other tasks can enter the actor and mutate state. Code after `await` must not assume that actor state is unchanged.

## nonisolated

The `nonisolated` keyword marks a declaration as not isolated to the surrounding actor or global actor. Use it only when the declaration does not touch isolated mutable state, such as immutable `Sendable` data.

## nonisolated(nonsending) (Swift 6.2+ behavior)

`nonisolated(nonsending)` prevents sending non-Sendable values across isolation while allowing an async function to run in the isolation of the caller. Use it to reduce `Sendable` friction when you do not need to hop executors.

## @concurrent (Swift 6.2+ behavior)

The `@concurrent` attribute opts a `nonisolated` async function into concurrent execution instead of inheriting the actor of the caller. Use it during migration when you enable `NonisolatedNonsendingByDefault`.

It is also valid on `Task { @concurrent in ... }` to opt the task body out of the enclosing actor isolation. Choose this when the synchronous prefix before the first `await` does not need the main actor.

## @preconcurrency

`@preconcurrency` suppresses `Sendable`-related diagnostics from a module that predates concurrency annotations. It reduces warning noise, but shifts thread-safety responsibility to you.

## Region-based isolation / sending

Region-based isolation models ownership transfer so the compiler can move certain non-Sendable values between regions safely. The `sending` keyword enforces that callers no longer use a value after transfer.

## AsyncSequence

`AsyncSequence` is a protocol for types that provide asynchronous, sequential iteration over elements. It conforms to the `for await` loop pattern for streaming data over time.

## AsyncStream

`AsyncStream` is a concrete `AsyncSequence` that bridges callback-based or delegate-based APIs to `async`/`await`. It provides `yield()` to emit values and `finish()` to complete the stream.

## Continuation

A continuation bridges callback-based APIs to `async`/`await`. `withCheckedContinuation` and `withCheckedThrowingContinuation` provide safe bridging with runtime checks. `withUnsafeContinuation` variants skip checks for performance-critical code.

## Task Local

`@TaskLocal` provides task-scoped storage that propagates values through the task hierarchy automatically. Declare it with `@TaskLocal`, access it via the static property on the wrapper, and child tasks inherit parent task locals.

## Cooperative thread pool

Swift runs tasks on a limited cooperative thread pool managed by the runtime. Tasks yield cooperatively at suspension points so other tasks can run. Avoid blocking operations that starve the pool.

## Executor

An executor schedules where and when actor code runs. `MainActor` uses the main thread executor, and custom actors use the default executor unless you specify a custom executor.

## Structured concurrency

Structured concurrency binds child tasks to parent tasks so child tasks complete before the parent scope exits. It provides automatic cancellation propagation and prevents orphaned tasks via `async let` and `TaskGroup`.

## Isolation domain

An isolation domain is a boundary that protects mutable state from concurrent access. Each actor instance and `@MainActor` defines an isolation domain that code crosses explicitly via `await`.

## Task priority

Task priority gives the runtime a hint about task importance, including `.high`, `.medium`, `.low`, `.userInitiated`, `.utility`, and `.background`. Higher priority tasks run first, and priority escalates when a high-priority task awaits a low-priority one.

## Cancellation

Cancellation is a cooperative mechanism that signals a task to stop. Check `Task.isCancelled` or call `Task.checkCancellation()` in long-running work. Cancellation propagates to child tasks in structured concurrency.

## Debounce

Debounce waits for a period of inactivity before emitting a value to reduce API calls for rapid inputs such as search fields. Use `debounce(for:tolerance:clock:)` in `AsyncAlgorithms`.

## Throttle

Throttle emits at most one value per time interval and discards intermediate values to prevent excessive calls from repeated actions. Use `throttle(for:clock:reducing:)` in `AsyncAlgorithms`.

## Merge (AsyncAlgorithms)

`merge` combines multiple asynchronous sequences into one and emits values as they arrive from any source. It interleaves elements based on emission timing and is a stable operator.

## CombineLatest (AsyncAlgorithms)

`combineLatest` combines multiple asynchronous sequences and emits a tuple whenever any source emits a new value. It always uses the latest value from each sequence and is a stable operator.

## Zip (AsyncAlgorithms)

`zip` combines multiple asynchronous sequences by pairing elements in order. It waits for all sequences to emit before producing a tuple and is a stable operator.

## AsyncChannel

`AsyncChannel` is an `AsyncSequence` with backpressure sending semantics. It allows multiple producers to send values safely to multiple consumers with flow control and is a stable operator.

## AsyncThrowingChannel

`AsyncThrowingChannel` works like `AsyncChannel`, but can emit errors through the stream. It is a stable operator.

## AsyncTimerSequence

`AsyncTimerSequence` is an `AsyncSequence` that emits a value at regular intervals. It replaces timer-based publishers and manual sleep loops and is a stable operator.
