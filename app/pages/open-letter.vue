<script setup lang="ts">
useSeoMeta({
  title: '关于本站',
  description: 'zeroroku 是一个数据观测站。站名的由来，以及站长写给观测者的一封信。',
})

const nameSteps = [
  { text: 'OB', note: '观测者的简称' },
  { text: 'ob', note: '写成小写' },
  { text: '06', note: '看起来很像' },
  { text: 'zeroroku', note: '06 的日语罗马字' },
]
</script>

<template>
  <AppPage title="关于本站" meta="致观测者" reading>
    <article class="letter">
      <p>你好，这里是 Jannchie见齐。zeroroku 是一个数据观测站，它的前身是 www.biliob.com——一个用来观测 B 站粉丝数变化的网站。</p>
      <p>OB 这个词的灵感，其实来源于星际争霸里一个单位的昵称。站名就是这么来的：</p>

      <ol class="letter__name">
        <li v-for="step in nameSteps" :key="step.text">
          <span class="letter__word">{{ step.text }}</span>
          <span class="letter__note">{{ step.note }}</span>
        </li>
      </ol>

      <p>
        很惭愧，当初的代码水平并不是很好，无论是 biliob 还是 zeroroku，它们都是充满漏洞、难以维护的代码库。它非常难以使用，感谢大家一直坚持到现在。
      </p>
      <p>
        啊，我说这话不是将要关停这个网站，而是如你所见，在编写下第一行代码的 8 年后，我打算用我目前掌握的最擅长的技术，重写整个网站。我不知道，也许现在的我能做得更好一些。至少有 AI 的加持，现在的我做得快了很多。
      </p>
      <p>
        回顾当初，有很多设定其实并不酷，比如看全部数据需要登录，数据也不能下载。在这个新的版本，我觉得可以做得更加 open 一些。
      </p>
      <p>
        不过目前一些功能还有缺失——其实从 biliob 到 zeroroku 已经缺失了很多，而现在缺得更多了。由于我现在是个身不由己的社会人，进展可能很慢。
      </p>

      <footer class="letter__sign">
        <span class="font-medium">Jannchie见齐</span>
        <span class="flex gap-4 text-sm">
          <a href="https://space.bilibili.com/1850091" target="_blank" rel="noopener noreferrer" class="text-link">B 站主页</a>
          <a href="https://github.com/Jannchie/zeroroku" target="_blank" rel="noopener noreferrer" class="text-link">GitHub</a>
        </span>
      </footer>
    </article>
  </AppPage>
</template>

<style>
/* 一封信：行宽收到每行约 38 个字，行距放宽 */
.letter { max-width: 36rem; padding-block: 1rem 2rem; font-size: 0.9375rem; line-height: 1.9; }
.letter > p { margin: 0 0 1.25em; }

/* 站名的由来：四步连成一行，窄处改成竖排 */
.letter__name { display: grid; grid-template-columns: repeat(3, 1fr) 1.6fr; margin: 1.75rem 0 2rem; padding: 1.25rem 0; border-block: 1px solid var(--line); list-style: none; }
.letter__name > li { display: grid; gap: 0.25rem; }
.letter__word { font-size: 1.75rem; font-weight: 500; line-height: 1.2; }
.letter__note { font-size: 0.75rem; line-height: 1.5; color: var(--text-3); }
.letter__name > li:not(:last-child) .letter__word::after { margin-left: 0.75rem; font-size: 1rem; font-weight: 400; color: var(--text-3); content: '→' / ''; }
@container content (max-width: 30rem) {
  .letter__name { grid-template-columns: 1fr; gap: 0.75rem; }
  .letter__name > li { grid-template-columns: 8.5rem 1fr; align-items: baseline; }
  .letter__name > li:not(:last-child) .letter__word::after { content: none; }
}

.letter__sign { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0.25rem 1rem; margin-top: 2.5rem; }
</style>
