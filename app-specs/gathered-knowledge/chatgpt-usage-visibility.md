# ChatGPT Usage Visibility in a Site

## Current limitation

ChatGPT can show a user's remaining allowance and next reset time in **Settings → Usage**. However, there is currently no documented API that allows a ChatGPT Site, MCP server, or ChatGPT Work integration to retrieve those values programmatically.

The application therefore cannot reliably display information such as:

```text
Weekly allowance remaining: 12%
Next reset: 1 day 8 hours
```

This would be useful in Vocabulary App 2.0. Before requesting a larger group of readings, the learner could see whether unused allowance is close to resetting and decide how much content to generate in advance. A Reading Manager could use the information to support deliberate, on-demand inventory generation rather than leaving the learner to switch between the application and ChatGPT settings.

The current percentage also cannot be converted into a reliable number of readings or card batches. ChatGPT usage depends on factors such as the selected model, input and output size, reasoning level, tools, and task complexity. The official documentation explicitly notes that the percentage remaining does not represent a fixed number of messages or tasks.

## What is available

The learner can inspect the authoritative values manually in ChatGPT:

```text
Settings → Usage
```

See [Understanding ChatGPT and Codex shared usage limits](https://help.openai.com/en/articles/20001625-understanding-chatgpt-and-codex-shared-usage-limits).

OpenAI also provides programmatic usage reporting for the separately billed API Platform, but those APIs report API-key activity. They do not expose a personal ChatGPT plan's remaining Work allowance or reset time to a Site. See [Reviewing API usage and costs](https://help.openai.com/en/articles/10478918-reviewing-api-usage-and-costs).
