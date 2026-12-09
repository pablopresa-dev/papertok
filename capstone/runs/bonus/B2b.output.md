## What this paper is about (abstract; original: Abstract)

The authors introduce a new model for representing language, called BERT. The name stands for Bidirectional Encoder Representations from Transformers.

BERT learns from plain text that nobody has labeled. In every layer it looks at the words on both sides of each word, left and right.

After this first stage, BERT can be adapted to a new task by adding just one extra output layer. The authors report that this gives top results on many tasks, such as answering questions and judging how sentences relate.

They report new best results on eleven language tasks. These include a GLUE score of 80.5% (up 7.7 points), MultiNLI accuracy of 86.7% (up 4.6 points), a SQuAD v1.1 test F1 of 93.2 (up 1.5 points), and a SQuAD v2.0 test F1 of 83.1 (up 5.1 points). F1 is a score that balances precision and completeness.

## Why look in both directions (intro; original: 1 Introduction)

Pre-training means first teaching a model general language from lots of text, then adapting it. This approach has been shown to help many language tasks.

There are two ways to use a pre-trained model. In the feature-based way, used by a model called ELMo, its outputs feed into a separate model built for the task. In the fine-tuning way, used by OpenAI GPT, the whole pre-trained model is trained a little more on the task.

The authors argue that past models read text in only one direction. GPT, for example, reads left to right, so each word sees only the words before it. They say this is a poor fit for tasks like question answering, where context from both sides matters.

BERT fixes this with a "masked language model". Some words are hidden at random, and the model must guess them from the words around them. This is like a fill-in-the-blank test. A second task, "next sentence prediction", teaches the model about pairs of sentences.

The authors claim three contributions. They show that two-way pre-training matters. They show it reduces the need for complex task-specific designs. And they set new best results on eleven tasks.

## Earlier work (background; original: 2 Related Work)

Researchers have long learned word representations from text, both with and without neural networks. Later work extended this to sentences and paragraphs.

ELMo joins two separately trained one-way models, one reading left to right and one right to left. The authors note it is feature-based and not deeply two-way.

Other work pre-trains whole text models and then fine-tunes them, which means few parts must be learned from scratch. GPT used this to reach earlier best results. Transfer from large labeled datasets has also worked, in language and in computer vision.

## How BERT works (methods; original: 3 BERT)

BERT has two steps. First it is pre-trained on unlabeled text. Then a copy is fine-tuned, with all its settings adjusted, on labeled data for each task.

BERT is built from Transformer layers, a common design that relates every word to every other word. There are two sizes. The base model has 12 layers and 110 million parameters, which are its adjustable numbers. The large model has 24 layers and 340 million parameters. The base model matches GPT's size so the two can be compared.

Text is split into word pieces from a 30,000-piece vocabulary. A special [CLS] token starts every input, and its final output summarizes the input for classification. Two text pieces are joined with a [SEP] token and marked as part A or part B.

In masked training, 15% of word pieces are picked. Of these, 80% are replaced with a [MASK] token, 10% with a random word, and 10% are left alone. This reduces the mismatch with fine-tuning, where [MASK] never appears.

In next sentence prediction, half the time part B truly follows part A. The other half it is a random sentence. The final model gets 97%–98% accuracy on this task.

Training used BooksCorpus (800 million words) and English Wikipedia (2,500 million words). The authors say whole documents are needed, not shuffled sentences, to get long stretches of text.

Fine-tuning is cheap by comparison. Every result can be reproduced in at most 1 hour on one Cloud TPU, a specialized chip, or a few hours on a GPU.

## Test results on 11 tasks (results; original: 4 Experiments)

GLUE is a set of varied language-understanding tests. Fine-tuning used batches of 32 examples for 3 passes over the data. Both BERT sizes beat all earlier systems on every task. Their average gains over the prior best were 4.5% and 7.0%. On the official leaderboard the large model scored 80.5, versus 72.8 for GPT. The large model beat the base model on all tasks, especially those with little training data.

SQuAD v1.1 has 100,000 crowd-made questions. The model must mark the answer inside a Wikipedia passage. It learns where answers start and end. The system was first fine-tuned on another question set, TriviaQA. The best BERT system beat the top leaderboard entry by 1.5 F1 as a group of models and 1.3 F1 as a single model. Without TriviaQA it lost only 0.1–0.4 F1.

SQuAD v2.0 adds questions with no answer in the passage. BERT treats "no answer" as pointing to the [CLS] token. It improved on the previous best by 5.1 F1.

SWAG has 113,000 examples where the model picks the most sensible of four sentence endings. The large model beat the dataset authors' baseline by 27.1% and GPT by 8.3%.

## Which parts matter (discussion; original: 5 Ablation Studies)

Removing next sentence prediction clearly hurt results on QNLI, MNLI, and SQuAD 1.1. A one-way, left-to-right version did worse on every task, with large drops on MRPC and SQuAD. Adding an extra two-way layer on top helped SQuAD but stayed far behind, and it hurt GLUE tasks.

The authors note that joining two one-way models, as ELMo does, costs twice as much and is less powerful than a deep two-way model.

Bigger models gave strictly better accuracy on all four tested datasets. This held even for MRPC, with only 3,600 training examples. The authors believe this is the first convincing evidence that very large models also help very small tasks, if pre-trained well enough. They hypothesize that fine-tuning lets small tasks benefit from richer representations.

They also tested BERT as a fixed feature source on a name-finding task, CoNLL-2003. Joining the top four layers' outputs came only 0.3 F1 behind full fine-tuning. So BERT works both ways.

In the appendix, training for 1 million steps gave almost 1.0% more MNLI accuracy than 500,000 steps. Masked training learned slightly slower than left-to-right training but led almost at once. Fine-tuning was fairly robust to masking choices, but using only [MASK] hurt the feature-based approach.

## Conclusion (conclusion; original: 6 Conclusion)

Recent results show that rich pre-training on unlabeled text is central to many language systems. Earlier work showed this for one-way models.

The authors say their main contribution is extending these findings to deep two-way models. This lets one pre-trained model handle a broad range of language tasks.