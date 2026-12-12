# 定理環境

## 群

::: {.definition #def:group}
集合 $G$ と演算 $\cdot$ の組が**群**であるとは，次を満たすことをいう．

- 結合律
- 単位元と逆元の存在
:::

::: {.theorem #thm:unit title="単位元の一意性．$e ∈ G$"}
群の単位元はただ一つである．
:::

::: proof
$e, e'$ が単位元なら $e = e e' = e'$．
:::

::: {.lemma #lem:inv}
逆元はただ一つである．
:::

::: {.proof title="[@lem:inv] の証明"}
省略する．
:::

## 例

::: {.corollary #cor:a}
[@thm:unit] と [@lem:inv] から従う．
:::

::: {.proposition #prop:a}
[@Thm:unit] より明らか．番号だけなら [-@prop:a]．
:::

::: example
整数全体 $\mathbb{Z}$ は加法について群である．
:::

::: {.remark}
可換とは限らない．
:::

::: {.screen}
関係のない div はそのまま．
:::
