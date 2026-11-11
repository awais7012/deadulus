# Condition label note (Stage 13, `hosted-moonshotai-kimi-k3`)

The six completed runs in this tree carry `"condition": "hosted-deepseek-v4.1-flash"` in
`trial.json`. That is a **labelling defect, not a data problem**: when this batch was launched the
condition label defaulted to a fixed string (the previous hosted model's name) because `--condition`
was not passed.

Which model actually ran is unambiguous and correct everywhere else:

* `run_start.model` = `moonshotai/kimi-k3`, `run_start.hosted_model` = `moonshotai/kimi-k3`,
  `run_start.backend` = `openrouter`;
* `trial.json.model` = `moonshotai/kimi-k3` and `trial.json.hosted.models` = `["moonshotai/kimi-k3"]`;
* every `model_call_end.hosted.model` = `moonshotai/kimi-k3`.

The label is left as recorded (results are write-once and are never edited in place). The harness
now derives the label from the model (`"hosted-" + model.replace("/", "-")`), so a rerun or any
later condition cannot inherit another model's name. The report prints both the stored condition and
the models recorded in the runs.
