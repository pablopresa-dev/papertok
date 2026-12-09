## What this paper introduces (abstract; original: Abstract)

The authors introduce BERT, a computer model that learns to represent language. The name stands for Bidirectional Encoder Representations from Transformers.

Earlier models read text in only one direction. BERT is trained on unlabeled text while looking at the words both before and after each word, in every layer.

After this training, BERT can be adapted to a new task by adding just one extra output layer. Tasks include answering questions and judging how two sentences relate.

BERT set new best results on eleven language tasks. It raised the GLUE benchmark score to 80.5% (7.7 points better). It reached 86.7% accuracy on MultiNLI (4.6 points better). On the SQuAD v1.1 question-answering test, its F1 score (a measure combining precision and completeness of answers) rose to 93.2 (1.5 points better). On SQuAD v2.0 it rose to 83.1 (5.1 points better).

## Why reading in both directions matters (intro; original: 1 Introduction)

First training a model on lots of general text, called pre-training, is known to help many language tasks.

There are two ways to reuse such a model. One feeds its outputs as extra inputs into a separate task-specific system, as ELMo does. The other, called fine-tuning, keeps nearly the whole model and adjusts all its settings on the new task, as OpenAI GPT does.

The authors argue both are held back because they learn by reading in one direction. In GPT, each word can only look at words to its left. This may be very harmful for tasks like question answering, where context from both sides is crucial.

BERT fixes this with a "masked language model". Some words are hidden at random, and the model must guess them from the surrounding words. This idea comes from fill-in-the-blank tests. A second task teaches the model whether one sentence follows another.

The authors claim three contributions: showing bidirectional pre-training matters, showing it reduces the need for heavily custom task designs, and improving eleven tasks. The code and models are public.

## Earlier approaches (background; original: 2 Related Work)

Researchers have long learned reusable word representations, first without and later with neural networks. These were extended to sentences and paragraphs.

ELMo joins a left-to-right model and a separate right-to-left model. It is not deeply bidirectional. Other work pre-trained whole text encoders and fine-tuned them, which means few settings must be learned from scratch. GPT used this to set earlier records.

Other work transferred knowledge from large labeled tasks, such as translation. In computer vision, fine-tuning models pre-trained on ImageNet is an effective recipe.

## How BERT works (methods; original: 3 BERT)

BERT has two steps. Pre-training uses unlabeled text. Fine-tuning starts from those learned settings and adjusts all of them on labeled data for each task.

BERT is built from stacked Transformer layers, a design that lets every word attend to every other word. The base version has 12 layers and 110 million adjustable numbers (parameters). The large version has 24 layers and 340 million. The base version matches GPT in size, but GPT's words can only look left.

Input text is split into word pieces from a 30,000-piece vocabulary. A special [CLS] token starts each input, and its output summarizes the whole input. Two text spans are separated by a [SEP] token and marked as span A or B. Each piece's input combines its identity, its span, and its position.

In masked training, 15% of word pieces are chosen. Of these, 80% are replaced by a [MASK] token, 10% by a random word, and 10% are left unchanged. This reduces a mismatch, because [MASK] never appears during fine-tuning.

In next-sentence training, half the time span B truly follows span A. Half the time it is a random sentence. The final model scores 97%–98% on this task.

Training text came from BooksCorpus (800 million words) and English Wikipedia (2,500 million words). Whole documents were used to get long continuous passages.

Fine-tuning plugs task inputs and outputs into BERT. It is cheap: every result can be reproduced in at most 1 hour on one Cloud TPU, or a few hours on a GPU.

## Results on 11 tasks (results; original: 4 Experiments)

GLUE is a collection of varied language-understanding tasks. Base and large BERT beat all systems on every task. Their average accuracy rose 4.5 and 7.0 points over the previous best. On MNLI, the largest task, the gain was 4.6 points. On the official leaderboard, large BERT scored 80.5 versus GPT's 72.8. The large model was sometimes unstable on small datasets, so several restarts were run.

SQuAD v1.1 has 100,000 questions, each answered by a passage span. BERT learns to score where the answer starts and ends. After first training on another question set, TriviaQA, the best ensemble beat the top leaderboard system by 1.5 F1, and the single model by 1.3 F1. It reached a test F1 of 93.2. Without TriviaQA, it lost only 0.1–0.4 F1.

SQuAD v2.0 allows questions with no answer. BERT treats "no answer" as pointing at the [CLS] token. It improved the previous best by 5.1 F1, reaching 83.1.

SWAG has 113,000 examples asking which of four continuations is most plausible. Large BERT beat the ESIM+ELMo baseline by 27.1 points and GPT by 8.3, reaching 86.3% on the test set.

## Which parts matter (discussion; original: 5 Ablation Studies)

Removing the next-sentence task hurt results noticeably on QNLI, MNLI and SQuAD 1.1.

A left-to-right version, comparable to GPT, did worse on all tasks. MRPC fell from 86.5 to 77.5, and SQuAD F1 from 87.9 to 77.8. Adding an extra bidirectional layer on top helped SQuAD (84.9) but remained far worse, and it hurt GLUE tasks.

Bigger models were strictly better on all four tested datasets, even MRPC with only 3,600 training examples. MNLI accuracy rose from 77.9 with 3 layers to 86.6 with 24. The authors believe this is the first convincing evidence that very large models help very small tasks, provided they are well pre-trained.

BERT can also be used without fine-tuning, by taking its outputs as fixed inputs to another model. On named-entity recognition (finding names in text), joining the top four layers' outputs scored 96.1 dev F1. That is only 0.3 behind full fine-tuning.

Appendix tests add more. Training for 1 million steps instead of 500,000 gave almost 1.0 point more MNLI accuracy. Masked training learns slightly slower than left-to-right training but overtakes it almost immediately. Fine-tuning was surprisingly robust to masking choices, but using only [MASK] hurt the fixed-output approach.

## Conclusion (conclusion; original: 6 Conclusion)

Recent work shows rich pre-training on unlabeled text is central to many language systems. It even lets tasks with little data benefit from deep one-direction models.

The authors' main contribution is extending this to deep bidirectional models. This lets one pre-trained model handle a broad set of language tasks.