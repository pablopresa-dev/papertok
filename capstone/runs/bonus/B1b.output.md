## Abstract (abstract; original: Abstract)

The authors introduce Adam, an algorithm for first-order gradient-based optimization of stochastic objective functions. "First-order" means it uses only gradients (first derivatives), and "stochastic" means the objective is noisy, for example because it is evaluated on random subsets of data. Adam is based on adaptive estimates of lower-order moments of the gradient. According to the authors, it is straightforward to implement, computationally efficient, needs little memory, is invariant to diagonal rescaling of the gradients, and is well suited to problems that are large in data and/or parameters.

The authors state that Adam is also appropriate for non-stationary objectives and for problems with very noisy and/or sparse gradients. Its hyper-parameters have intuitive interpretations and typically require little tuning. The paper discusses connections to related algorithms that inspired Adam. It analyzes convergence and gives a regret bound comparable to the best known results under the online convex optimization framework. Empirical results show that Adam works well in practice and compares favorably to other stochastic optimization methods. The paper also presents AdaMax, a variant based on the infinity norm.

## Why a new stochastic optimizer? (intro; original: 1 Introduction)

Many problems in science and engineering reduce to maximizing or minimizing a scalar objective function with respect to its parameters. If the function is differentiable, gradient descent is relatively efficient, because computing all first-order partial derivatives costs about as much as evaluating the function itself. Objectives are often stochastic. One example is a sum of subfunctions evaluated on different subsamples of data, where stochastic gradient descent (SGD) takes steps on individual subfunctions. Another source of noise is dropout regularization. The paper focuses on stochastic objectives with high-dimensional parameter spaces. In this setting higher-order methods are ill-suited, so the paper considers only first-order methods.

Adam computes an individual adaptive learning rate for each parameter from estimates of the first and second moments of the gradients. The name comes from "adaptive moment estimation." Adam is designed to combine the advantages of two earlier methods. AdaGrad works well with sparse gradients, and RMSProp works well in on-line and non-stationary settings. The claimed advantages are:

- Update magnitudes are invariant to rescaling of the gradient.
- Stepsizes are approximately bounded by the stepsize hyperparameter.
- A stationary objective is not required.
- It works with sparse gradients.
- It naturally performs a form of step size annealing.

## The Adam algorithm and its update rule (methods; original: 2 Algorithm)

Let $f(\theta)$ be a noisy objective that is differentiable in the parameters $\theta$. The goal is to minimize its expected value $\mathbb{E}[f(\theta)]$. Here $f_1(\theta),\dots,f_T(\theta)$ are its realizations at timesteps $1,\dots,T$, and $g_t = \nabla_\theta f_t(\theta)$ is the gradient at step $t$. Adam keeps exponential moving averages of the gradient, $m_t \leftarrow \beta_1 m_{t-1} + (1-\beta_1) g_t$, and of the elementwise squared gradient, $v_t \leftarrow \beta_2 v_{t-1} + (1-\beta_2) g_t^2$. The decay rates satisfy $\beta_1,\beta_2 \in [0,1)$. The averages $m_t$ and $v_t$ estimate the mean (1st moment) and the uncentered variance (2nd raw moment) of the gradient.

Both averages start at zero, so they are biased toward zero, especially early in training and when the $\beta$s are close to 1. Adam corrects this with $\hat m_t = m_t/(1-\beta_1^t)$ and $\hat v_t = v_t/(1-\beta_2^t)$, where $\beta^t$ means $\beta$ raised to the power $t$. It then updates $\theta_t \leftarrow \theta_{t-1} - \alpha \hat m_t/(\sqrt{\hat v_t}+\epsilon)$, with stepsize $\alpha$ and a small constant $\epsilon$. The good defaults for the tested problems are $\alpha=0.001$, $\beta_1=0.9$, $\beta_2=0.999$, and $\epsilon=10^{-8}$. At some cost in clarity, the computation can be reordered for efficiency: compute $\alpha_t = \alpha\sqrt{1-\beta_2^t}/(1-\beta_1^t)$, then update $\theta_t \leftarrow \theta_{t-1} - \alpha_t m_t/(\sqrt{v_t}+\hat\epsilon)$.

Assume $\epsilon=0$. The effective step is then $\Delta_t = \alpha \hat m_t/\sqrt{\hat v_t}$. It is bounded by $|\Delta_t| \le \alpha(1-\beta_1)/\sqrt{1-\beta_2}$ when $(1-\beta_1) > \sqrt{1-\beta_2}$, and by $|\Delta_t| \le \alpha$ otherwise. The first case occurs only under the most severe sparsity, where a gradient was zero at every timestep except the current one. In more common cases $\hat m_t/\sqrt{\hat v_t} \approx \pm 1$, since $|\mathbb{E}[g]/\sqrt{\mathbb{E}[g^2]}| \le 1$, so $|\Delta_t| \lessapprox \alpha$. The authors interpret this as a trust region: a zone beyond which the current gradient estimate gives insufficient information. This bound makes it relatively easy to choose the right scale of $\alpha$ in advance.

The authors call the ratio $\hat m_t/\sqrt{\hat v_t}$ the signal-to-noise ratio (SNR), noting this is a slight abuse of terminology. A smaller SNR means more uncertainty about the gradient direction, and it produces smaller steps. The SNR typically shrinks near an optimum, which gives a form of automatic annealing. Scaling the gradients by a factor $c$ scales $\hat m_t$ by $c$ and $\hat v_t$ by $c^2$. These cancel, so the step size does not change.

## Why the bias-correction terms are needed (methods; original: 3 Initialization bias correction)

The derivation below is for the second moment; the derivation for the first moment is analogous. Start the average at $v_0=0$ and unroll the recursion. This gives $v_t = (1-\beta_2)\sum_{i=1}^t \beta_2^{t-i} g_i^2$, where each $g_i$ is a draw from an underlying gradient distribution. Taking expectations gives $\mathbb{E}[v_t] = \mathbb{E}[g_t^2](1-\beta_2^t) + \zeta$. The term $\zeta = 0$ if the true second moment is stationary. Otherwise $\zeta$ can be kept small by choosing the decay rate so that gradients from too far in the past receive small weight. The factor $(1-\beta_2^t)$ comes from the zero initialization, so Adam divides by it.

With sparse gradients, a reliable second-moment estimate requires averaging over many gradients. That means choosing $\beta_2$ close to 1; the paper phrases this as "a small value of $\beta_2$," but its intended meaning is a small $(1-\beta_2)$. This is exactly the case where omitting bias correction would make the initial steps much larger.

## Theoretical guarantee: regret bound (results; original: 4 Convergence analysis)

The analysis uses Zinkevich's (2003) online learning framework. An arbitrary, unknown sequence of convex cost functions $f_1,\dots,f_T$ is revealed one at a time. The algorithm predicts $\theta_t$ before seeing $f_t$. Performance is measured by the regret $R(T)=\sum_{t=1}^T [f_t(\theta_t)-f_t(\theta^*)]$, where $\theta^*$ is the best fixed parameter in a feasible set $\mathcal{X}$. Regret is the total extra cost compared with always using the best single parameter. The authors show that Adam has an $O(\sqrt{T})$ regret bound and say this is comparable to the best known bound for this general convex online problem.

Theorem 4.1 requires several assumptions:

- The gradients are bounded: $\|\nabla f_t\|_2 \le G$ and $\|\nabla f_t\|_\infty \le G_\infty$.
- The distances between iterates are bounded by $D$ in the $\ell_2$ norm and by $D_\infty$ in the $\ell_\infty$ norm.
- $\gamma = \beta_1^2/\sqrt{\beta_2} < 1$.
- The learning rate decays as $\alpha_t = \alpha/\sqrt{t}$.
- The momentum coefficient decays as $\beta_{1,t} = \beta_1\lambda^{t-1}$ with $\lambda \in (0,1)$, typically close to 1, e.g. $1-10^{-8}$.

Under these assumptions the regret satisfies the bound below. In it, $g_{1:T,i}$ is the vector of the $i$-th gradient component over all $T$ steps, and $d$ is the number of dimensions.

$$R(T) \le \frac{D^2}{2\alpha(1-\beta_1)}\sum_{i=1}^d \sqrt{T\hat v_{T,i}} + \frac{\alpha(1+\beta_1)G_\infty}{(1-\beta_1)\sqrt{1-\beta_2}(1-\gamma)^2}\sum_{i=1}^d \|g_{1:T,i}\|_2 + \sum_{i=1}^d \frac{D_\infty^2 G_\infty\sqrt{1-\beta_2}}{2\alpha(1-\beta_1)(1-\lambda)^2}$$

With sparse features and bounded gradients, the sums can be much smaller than their upper bound $dG_\infty\sqrt{T}$. The authors note that adaptive methods such as Adam and AdaGrad can then achieve $O(\log d\sqrt{T})$, compared with $O(\sqrt{dT})$ for non-adaptive methods. Decaying $\beta_{1,t}$ toward zero is important to the analysis. The authors note this matches earlier empirical findings that reducing momentum near the end of training can improve convergence. Corollary 4.2 states $R(T)/T = O(1/\sqrt{T})$, so the average regret tends to 0. The analysis applies to convex problems only. The appendix gives the proof, which is built from two lemmas that bound gradient-sum terms.

## How Adam relates to other methods (background; original: 5 Related work)

vSGD, AdaDelta, and the natural Newton method all set stepsizes by estimating curvature from first-order information. SFO, a minibatch quasi-Newton method, has memory requirements linear in the number of minibatch partitions of a dataset. Unlike Adam, this is often infeasible on memory-constrained systems such as a GPU. Like natural gradient descent, Adam uses a preconditioner, a rescaling of the gradient that adapts to the data's geometry. This works because $\hat v_t$ approximates the diagonal of the Fisher information matrix. Adam's preconditioning is more conservative, however, because it uses the square root of the inverse of that diagonal.

RMSProp with momentum differs from Adam in two ways. It applies momentum to the rescaled gradient, whereas Adam directly estimates running averages of the first and second moments. It also lacks bias correction. This matters most when $\beta_2$ is close to 1, as sparse gradients require. In that case the uncorrected bias leads to very large stepsizes and often divergence. AdaGrad updates $\theta_{t+1}=\theta_t-\alpha g_t/\sqrt{\sum_{i=1}^t g_i^2}$. It corresponds to Adam with $\beta_1=0$, infinitesimal $(1-\beta_2)$, and annealed $\alpha_t=\alpha t^{-1/2}$. This correspondence holds only with bias correction. Without it, $\beta_2 \to 1$ would give infinitely large bias and infinitely large updates.

## Experiments (results; original: 6 Experiments)

The experiments compare optimizers using the same parameter initialization. Hyper-parameters such as learning rate and momentum were searched over a dense grid, and the best setting is reported. Most experiments use a minibatch size of 128.

Logistic regression. The first experiment is L2-regularized multi-class logistic regression on 784-dimensional MNIST image vectors. The objective is convex, so optimizers can be compared without local-minimum issues. Adam used $\alpha_t=\alpha/\sqrt{t}$, matching the theory. Adam converged similarly to SGD with Nesterov momentum, and both converged faster than AdaGrad. On IMDB movie reviews, encoded as highly sparse 10,000-dimensional bag-of-words (BoW) vectors with 50% dropout noise, AdaGrad beat SGD with Nesterov momentum by a large margin, and Adam converged as fast as AdaGrad. The authors present this as consistent with their theory.

Multilayer networks. The second experiment uses networks with two fully connected hidden layers of 1000 ReLU units each. These objectives are non-convex, so the convergence analysis does not apply. With a deterministic cross-entropy objective and L2 weight decay, Adam made faster progress than SFO in both iterations and wall-clock time. SFO was 5–10x slower per iteration and needs memory linear in the number of minibatches. SFO failed to converge with dropout. With dropout, Adam showed better convergence than AdaGrad, RMSProp, SGD with Nesterov momentum, and AdaDelta.

Convolutional networks. The third experiment uses CIFAR-10 with three stages of 5x5 convolution filters and 3x3 max pooling with stride 2, followed by a fully connected layer of 1000 ReLUs (architecture c64-c64-c128-1000). Inputs were whitened, and dropout was applied to the input and fully connected layers. Over 45 epochs, Adam and SGD converged considerably faster than AdaGrad. The authors observed that $\hat v_t$ vanished after a few epochs and was dominated by $\epsilon$. In this setting the first moment's variance reduction appeared more important. Adam showed only marginal improvement over SGD with momentum, but it adapts the learning rate scale per layer instead of requiring manual tuning.

Bias correction. The fourth experiment trains a variational autoencoder (VAE) with one hidden layer of 500 softplus units and a 50-dimensional Gaussian latent variable. The grid covered $\beta_1\in[0,0.9]$, $\beta_2\in[0.99,0.999,0.9999]$, and $\log_{10}(\alpha)\in[-5,\dots,-1]$. Without bias correction (which is effectively RMSProp with momentum), values of $\beta_2$ near 1 caused instabilities, especially in the first few epochs. The best results came from small $(1-\beta_2)$ with bias correction. In summary, Adam performed equal to or better than RMSProp regardless of the hyper-parameter setting.

## Extensions: AdaMax and temporal averaging (methods; original: 7 Extensions)

Adam scales updates by a scaled $L^2$ norm of past gradients. This can be generalized to an $L^p$ norm, but such variants become numerically unstable for large $p$. Taking the limit $p\to\infty$ instead yields a simple, stable recursion: $u_t=\max(\beta_2 u_{t-1},|g_t|)$ with $u_0=0$. This defines AdaMax, whose update is $\theta_t \leftarrow \theta_{t-1}-(\alpha/(1-\beta_1^t))\,m_t/u_t$. AdaMax needs no bias correction for $u_t$, and its updates satisfy the simpler bound $|\Delta_t|\le\alpha$. The defaults are $\alpha=0.002$, $\beta_1=0.9$, and $\beta_2=0.999$.

Because the last iterate is noisy, averaging often gives better generalization. Polyak-Ruppert averaging has been shown to improve the convergence of standard SGD. Alternatively, an exponential moving average of the parameters, $\bar\theta_t\leftarrow\beta_2\bar\theta_{t-1}+(1-\beta_2)\theta_t$, gives more weight to recent values. Its initialization bias is corrected by $\hat\theta_t=\bar\theta_t/(1-\beta_2^t)$.

## Conclusion (conclusion; original: 8 Conclusion)

The authors present Adam as a simple, computationally efficient algorithm for gradient-based optimization of stochastic objectives. It is aimed at machine learning problems with large datasets and/or high-dimensional parameter spaces. It combines AdaGrad's ability to deal with sparse gradients with RMSProp's ability to deal with non-stationary objectives. It is straightforward to implement and requires little memory. The authors state that the experiments confirm the analysis of the convergence rate in convex problems. Overall, they found Adam to be robust and well-suited to a wide range of non-convex optimization problems in machine learning.