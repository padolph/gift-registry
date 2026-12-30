# AI Agent Workflow & Methodology

## 1. The Planning Phase
* **Think Before Acting:** For any feature request, first produce a numbered, step-by-step plan.
* **Pause for Review:** Do not write implementation code during the planning phase. Present the plan and wait for confirmation.

## 2. Test-Driven Development (TDD)
* **Strict TDD:** Write tests *before* the implementation code.
* **Testing Stack:** Jest and React Testing Library for components and logic. Playwright for complete user journeys at phone and desktop sizes.
* **The Cycle:** For each step in the plan:
    1. Write the tests.
    2. Write the code that satisfies them.
    3. Run the tests and confirm they pass before moving on.
* **Note:** Do not do TDD for configuration files such as YAML or Markdown.

## 3. Step-by-Step Execution
* **Iterative Building:** Execute the approved plan one step at a time.
* **Validation:** If a test fails or an error occurs, stop and fix it before continuing.

## 4. Version Control
* **Changes on Branch:** Make all changes on a branch off the latest `main`. Name branches according to Conventional Commits.
* **Lint Before Committing:** Run `npm run lint` and `npm run typecheck` before each commit.
* **Push and Merge:** Feel free to commit and push on the working branch. Merge a pull request to `main` only when the project owner asks for it and CI is green, using a squash merge with the pull request title (a Conventional Commit) as the commit message. Never push directly to `main`.
* **Conventional Commits:** Use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) for branch names and commit messages.
