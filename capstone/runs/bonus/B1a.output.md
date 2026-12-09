## Abstract (abstract; original: ABSTRACT)

The authors introduce Adam, an algorithm for first-order gradient-based optimization of stochastic (noisy) objective functions. It is based on adaptive estimates of lower-order moments of the gradient. Adam is straightforward to implement, computationally efficient, and needs little memory. It is invariant to diagonal rescaling of the gradients, and it suits problems that are large in data and/or parameters.

Adam is also appropriate for non-stationary objectives and for very noisy and/or sparse gradients. Its hyper-parameters have intuitive interpretations and typically require little tuning. The paper analyzes convergence and gives a regret bound comparable to the best known results in the online convex optimization framework. Experiments show Adam compares favorably to other stochastic optimizers. The paper also discusses AdaMax, a variant based on the infinity norm.

## Why a new stochastic optimizer (intro; original: 1 INTRODUCTION)

Many problems can be cast as minimizing or maximizing a scalar objective with respect to its parameters. If the objective is differentiable, gradient descent is relatively efficient, because computing all first-order partial derivatives costs about as much as evaluating the function. Objectives are often stochastic. For example, they may be a sum of subfunctions evaluated on different data subsamples, so one can step on individual subfunctions. This is stochastic gradient descent (SGD), which has been central to advances such as deep learning. Noise can also come from regularization such as dropout. The paper focuses on high-dimensional parameter spaces, where higher-order methods are ill-suited, so it restricts attention to first-order methods.

Adam (adaptive moment estimation) computes an individual adaptive learning rate for each parameter from estimates of the gradients' first and second moments. It aims to combine AdaGrad, which works well with sparse gradients, and RMSProp, which works well in on-line and non-stationary settings. The claimed advantages are as follows. Update magnitudes are invariant to gradient rescaling. Stepsizes are approximately bounded by the stepsize hyperparameter. No stationary objective is required. The method works with sparse gradients. It naturally performs a form of step size annealing.

## The Adam algorithm and its update rule (methods; original: 2 ALGORITHM)

Let $f(\theta)$ be a noisy scalar objective that is differentiable in the parameters $\theta$. The goal is to minimize its expected value $\mathbb{E}[f(\theta)]$. The realizations at timesteps $1,\dots,T$ are $f_1(\theta),\dots,f_T(\theta)$, and $g_t = \nabla_\theta f_t(\theta)$ is the gradient at step $t$. At each step, Adam updates exponential moving averages of the gradient and of the elementwise squared gradient:
$$m_t = \beta_1 m_{t-1} + (1-\beta_1) g_t, \quad v_t = \beta_2 v_{t-1} + (1-\beta_2) g_t^2.$$
Here $\beta_1, \beta_2 \in [0,1)$ are decay rates. The term $m_t$ estimates the mean (first moment), and $v_t$ estimates the uncentered variance (second raw moment).

Both averages start at zero, so they are biased toward zero. The bias is strongest in early steps and when the $\beta$s are close to 1. Adam corrects for this with $\hat m_t = m_t/(1-\beta_1^t)$ and $\hat v_t = v_t/(1-\beta_2^t)$. It then updates $\theta_t = \theta_{t-1} - \alpha\, \hat m_t/(\sqrt{\hat v_t} + \epsilon)$, where $\alpha$ is the stepsize and $\epsilon$ is a small constant. The default settings for the tested problems are $\alpha = 0.001$, $\beta_1 = 0.9$, $\beta_2 = 0.999$, and $\epsilon = 10^{-8}$. A more efficient but less clear ordering uses $\alpha_t = \alpha \sqrt{1-\beta_2^t}/(1-\beta_1^t)$ and $\theta_t = \theta_{t-1} - \alpha_t m_t/(\sqrt{v_t} + \hat\epsilon)$.

With $\epsilon = 0$, the effective step is $\Delta_t = \alpha \hat m_t/\sqrt{\hat v_t}$. It has two upper bounds. If $(1-\beta_1) > \sqrt{1-\beta_2}$, then $|\Delta_t| \le \alpha(1-\beta_1)/\sqrt{1-\beta_2}$; otherwise $|\Delta_t| \le \alpha$. The first case happens only under the most severe sparsity, where a gradient has been zero at every step except the current one. In more common cases $\hat m_t/\sqrt{\hat v_t} \approx \pm 1$, so $|\Delta_t| \lessapprox \alpha$. The authors interpret this as a trust region, which typically makes the right scale of $\alpha$ easy to know in advance.

The authors loosely call $\hat m_t/\sqrt{\hat v_t}$ the signal-to-noise ratio (SNR). A smaller SNR means more uncertainty about the gradient direction, and it shrinks the step. The SNR typically approaches 0 near an optimum, which gives a form of automatic annealing. The step is also scale-invariant: rescaling $g$ by $c$ gives $(c\hat m_t)/\sqrt{c^2 \hat v_t} = \hat m_t/\sqrt{\hat v_t}$.

## Correcting the zero-initialization bias (methods; original: 3 INITIALIZATION BIAS CORRECTION)

The derivation is given for $v_t$; the derivation for $m_t$ is analogous. With $v_0 = 0$, unrolling the recursion gives $v_t = (1-\beta_2)\sum_{i=1}^t \beta_2^{t-i} g_i^2$. Taking expectations gives
$$\mathbb{E}[v_t] = \mathbb{E}[g_t^2](1-\beta_2^t) + \zeta.$$
Here $\zeta = 0$ if the true second moment is stationary. Otherwise $\zeta$ can be kept small by choosing the decay rate so that old gradients get small weight. The remaining factor $(1-\beta_2^t)$ comes from the zero initialization, and Adam divides by it.

With sparse gradients, a reliable second-moment estimate requires averaging over many gradients, which calls for $\beta_2$ close to 1. In exactly this case, omitting bias correction would make the initial steps much larger.

## Convergence guarantee in online convex optimization (methods; original: 4 CONVERGENCE ANALYSIS)

The analysis uses Zinkevich's online learning framework, with an unknown sequence of convex costs $f_1,\dots,f_T$. Performance is measured by regret $R(T) = \sum_{t=1}^T [f_t(\theta_t) - f_t(\theta^*)]$, where $\theta^*$ is the best fixed parameter in a feasible set $\mathcal{X}$. Two pieces of notation are needed. The vector $g_{1:t,i}$ collects the $i$-th gradient coordinate across steps up to $t$, and $\gamma = \beta_1^2/\sqrt{\beta_2}$.

Theorem 4.1 makes the following assumptions. Gradients are bounded, with $\|\nabla f_t\|_2 \le G$ and $\|\nabla f_t\|_\infty \le G_\infty$. Adam's iterates are bounded in distance, by $D$ in the 2-norm and $D_\infty$ in the infinity norm. The decay rates satisfy $\gamma < 1$. The schedules are $\alpha_t = \alpha/\sqrt{t}$ and $\beta_{1,t} = \beta_1 \lambda^{t-1}$ with $\lambda \in (0,1)$; $\lambda$ is typically close to 1, e.g. $1-10^{-8}$. Under these assumptions,
$$R(T) \le \frac{D^2}{2\alpha(1-\beta_1)}\sum_{i=1}^d \sqrt{T\hat v_{T,i}} + \frac{\alpha(1+\beta_1)G_\infty}{(1-\beta_1)\sqrt{1-\beta_2}(1-\gamma)^2}\sum_{i=1}^d \|g_{1:T,i}\|_2 + \sum_{i=1}^d \frac{D_\infty^2 G_\infty \sqrt{1-\beta_2}}{2\alpha(1-\beta_1)(1-\lambda)^2}.$$
This is an $O(\sqrt{T})$ regret bound, comparable to the best known bound for this problem. The proof is in the appendix.

When features are sparse and gradients bounded, the summation terms can be much smaller than their upper bound $dG_\infty\sqrt{T}$. For the function classes in Duchi et al., adaptive methods such as Adam and AdaGrad can achieve $O(\log d\sqrt{T})$, compared with $O(\sqrt{dT})$ for non-adaptive methods. Decaying $\beta_{1,t}$ toward zero is important for the analysis. It also matches earlier empirical findings that reducing momentum late in training can help. Corollary 4.2 states that $R(T)/T = O(1/\sqrt{T})$, so the average regret goes to 0 as $T \to \infty$.

## How Adam relates to other methods (background; original: 5 RELATED WORK)

vSGD, AdaDelta, and the natural Newton method all set stepsizes by estimating curvature from first-order information. SFO (Sum-of-Functions Optimizer) is a minibatch quasi-Newton method. Unlike Adam, it needs memory linear in the number of minibatch partitions, which is often infeasible on a GPU. Like natural gradient descent, Adam preconditions using the data geometry, because $\hat v_t$ approximates the diagonal of the Fisher information matrix. Adam is more conservative, however, because it uses the square root of the inverse.

RMSProp with momentum applies momentum to the rescaled gradient. Adam instead estimates updates directly from running averages of the first and second moments. RMSProp also lacks bias correction. This matters most when $\beta_2$ is near 1, as sparse gradients require, because uncorrected bias then leads to very large steps and often divergence. AdaGrad updates $\theta_{t+1} = \theta_t - \alpha g_t/\sqrt{\sum_{i=1}^t g_i^2}$. It corresponds to Adam with $\beta_1 = 0$, infinitesimal $(1-\beta_2)$, and $\alpha_t = \alpha t^{-1/2}$. This correspondence fails without bias correction, which would give infinitely large updates.

## Experiments: logistic regression and neural networks (results; original: 6 EXPERIMENTS)

When comparing optimizers, all methods used the same parameter initialization. Hyper-parameters such as learning rate and momentum were searched on a dense grid, and the best setting was reported. Unless noted, the minibatch size was 128.

The first experiment used L2-regularized multi-class logistic regression, which is convex, on MNIST 784-dimensional image vectors, with stepsize $\alpha_t = \alpha/\sqrt{t}$. Adam converged similarly to SGD with Nesterov momentum, and both converged faster than AdaGrad. On IMDB reviews encoded as sparse 10,000-word bag-of-words vectors, with and without 50% dropout, AdaGrad beat SGD with Nesterov momentum by a large margin. Adam converged as fast as AdaGrad, which the authors describe as consistent with their theory.

The second experiment used a non-convex multi-layer network: two fully connected hidden layers with 1000 ReLU units each. The convergence analysis does not apply here. With a deterministic cross-entropy objective plus L2 weight decay, Adam progressed faster than SFO in both iterations and wall-clock time. SFO was 5-10x slower per iteration and failed to converge with stochastic dropout regularization. With dropout, Adam showed better convergence than the other stochastic first-order methods tested.

## Experiments: CNNs and the bias-correction test (results; original: —)

The CNN for CIFAR-10 had three stages of 5x5 convolutions and 3x3 max pooling with stride 2, followed by 1000 ReLU units, with whitened inputs and dropout. Adam and AdaGrad both lowered the cost rapidly at first. Over 45 epochs, however, Adam and SGD converged considerably faster than AdaGrad. After a few epochs $\hat v_t$ vanished and was dominated by $\epsilon$, so it approximated the cost geometry poorly. Variance reduction through the first moment mattered more. Adam improved only marginally over SGD with momentum, but it adapts learning-rate scale per layer instead of requiring manual choice.

The bias-correction test trained a variational auto-encoder (VAE) with 500 softplus hidden units and a 50-dimensional Gaussian latent. It varied $\beta_1 \in [0, 0.9]$, $\beta_2 \in [0.99, 0.999, 0.9999]$, and $\log_{10}(\alpha) \in [-5,\dots,-1]$. Without bias correction, which is equivalent to RMSProp with momentum, $\beta_2$ near 1 caused instabilities, especially in the first epochs. The best results came from small $(1-\beta_2)$ with bias correction. Adam performed equal to or better than RMSProp at every hyper-parameter setting.

## Extensions: AdaMax and temporal averaging (methods; original: 7 EXTENSIONS)

Adam scales gradients inversely to an L2-type norm of current and past gradients. Generalizing to an $L^p$ norm is numerically unstable for large $p$. Letting $p \to \infty$, however, gives the stable recursion $u_t = \max(\beta_2 u_{t-1}, |g_t|)$ with $u_0 = 0$. This method is AdaMax. It needs no bias correction for $u_t$ and updates $\theta_t = \theta_{t-1} - (\alpha/(1-\beta_1^t)) m_t/u_t$. Its step bound is simpler, $|\Delta_t| \le \alpha$. The defaults are $\alpha = 0.002$, $\beta_1 = 0.9$, and $\beta_2 = 0.999$.

Because the last iterate is noisy, averaging often generalizes better. An exponential moving average of the parameters, $\bar\theta_t = \beta_2\bar\theta_{t-1} + (1-\beta_2)\theta_t$, takes one extra line of code. It is bias-corrected by $\hat\theta_t = \bar\theta_t/(1-\beta_2^t)$.

## Conclusion (conclusion; original: 8 CONCLUSION)

The authors present a simple, computationally efficient algorithm for gradient-based optimization of stochastic objectives. It targets large datasets and/or high-dimensional parameter spaces. It combines AdaGrad's handling of sparse gradients with RMSProp's handling of non-stationary objectives, is easy to implement, and needs little memory. The experiments confirm the convergence-rate analysis for convex problems. Overall, the authors found Adam robust and well suited to a wide range of non-convex machine-learning optimization problems.