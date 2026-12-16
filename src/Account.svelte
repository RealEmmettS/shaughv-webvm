<script>
  import { connect, configured, profile } from './progress.svelte.js'
  import { onMount } from 'svelte'
  import { ArrowRight, Check, LogOut, X } from '@lucide/svelte'
  let { classic, signout, finish } = $props()
  let error = $state(''),
    phase = $state('arrive'),
    stage,
    dx = $state(0),
    dy = $state(0),
    working = $state(false),
    reduced = false
  const timers = []
  function after(fn, ms) {
    timers.push(setTimeout(fn, reduced ? 0 : ms))
  }
  function move(e) {
    if (reduced || e.pointerType === 'touch') return
    dx = e.clientX / innerWidth - 0.5
    dy = e.clientY / innerHeight - 0.5
  }
  async function run() {
    working = true
    phase = 'working'
    try {
      await connect(signout)
    } catch (e) {
      error = e.message
      working = false
      phase = 'ready'
      return
    }
    after(() => (phase = 'success'), 1150)
    after(() => (phase = 'depart'), 2340)
    after(() => finish(), 3400)
  }
  onMount(() => {
    reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    stage.focus()
    after(() => {
      if (!working) phase = 'ready'
    }, 1000)
    return () => timers.forEach(clearTimeout)
  })
  const skyline = Array.from({ length: 52 }, (_, i) => ({
    x: i * 34,
    h: 36 + ((i * 119) % 19) * 8 + (i % 5) * 10,
  }))
</script>

<div
  class="scene {phase}"
  class:signout
  bind:this={stage}
  role="dialog"
  aria-label={configured ? (signout ? 'Sign out' : 'Sign in') : 'Account preview'}
  aria-modal="true"
  tabindex="-1"
  onpointermove={move}
  onkeydown={(e) => {
    if (e.key === 'Escape') finish()
  }}
  style={'--x:' + dx + ';--y:' + dy}
>
  <div class="stars"></div>
  <div class="horizon">
    <div class="sun"></div>
    <svg
      class="buildings"
      viewBox="0 0 1750 290"
      preserveAspectRatio="none"
      shape-rendering="crispEdges"
      aria-hidden="true"
    >
      <defs
        ><pattern id="windows" width="14" height="24" patternUnits="userSpaceOnUse"
          ><rect width="14" height="24" fill="var(--building)" /><path
            fill="var(--window)"
            d="M3 3h3v4H3zM10 15h3v4h-3z"
          /></pattern
        ></defs
      >
      {#each skyline as b, i}
        <rect x={b.x} y={270 - b.h} width={42} height={b.h + 20} fill="url(#windows)" />
        {#if i % 3 === 0}<path
            d={'M' + (b.x + 12) + ' ' + (274 - b.h) + 'v-20h13v20h-6v-41'}
            stroke="var(--building)"
            stroke-width="4"
            fill="var(--building)"
          />{/if}
      {/each}
    </svg>
  </div>
  <div class="desk"><div></div></div>
  <div class="station">
    <div class="bezel">
      <div class="glass">
        <div class="inner">
          {#if phase === 'working'}
            <div class="loading"></div>
            <h2>{signout ? 'Signing out…' : 'Connecting…'}</h2>
          {:else if phase === 'success' || phase === 'depart'}
            <Check size={42} />
            <h2>
              {signout ? 'Signed out' : 'Welcome, ' + (configured ? profile.name.split(' ')[0] : 'Alex')}
            </h2>
            <p>{signout ? 'See you next session.' : 'Your workspace is ready.'}</p>
          {:else}
            <div class="prompt-mark">&gt;_</div>
            <h2>{signout ? 'Sign out?' : 'Welcome to ShaughVM'}</h2>
            <p>
              {signout
                ? 'Your Linux files stay in this browser.'
                : configured
                  ? 'Sign in to keep your lesson progress across devices.'
                  : 'Preview the account experience. Progress stays in this tab.'}
            </p>
            <button class="go" onclick={run}>
              {#if signout}<LogOut size={19} />Sign out{:else}
                <svg viewBox="0 0 24 24" width="21" fill="currentColor" aria-hidden="true"
                  ><path
                    d="M12 .6a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.2c-3.4.7-4.1-1.4-4.1-1.4-.6-1.4-1.4-1.8-1.4-1.8-1.1-.8.1-.8.1-.8 1.2.1 1.9 1.2 1.9 1.2 1.1 1.9 2.8 1.4 3.5 1 .1-.8.4-1.4.8-1.7-2.7-.3-5.5-1.4-5.5-6A4.7 4.7 0 0 1 5.6 8.4c-.1-.3-.6-1.6.1-3.4 0 0 1-.3 3.4 1.3a12 12 0 0 1 6.2 0C17.6 4.7 18.6 5 18.6 5c.7 1.8.2 3.1.1 3.4A4.7 4.7 0 0 1 20 11.7c0 4.6-2.8 5.7-5.5 6 .4.4.8 1.1.8 2.2v3.5c0 .3.2.7.8.6A12 12 0 0 0 12 .6"
                  /></svg
                >
                {configured ? 'Continue with GitHub' : 'Preview GitHub sign-in'}
              {/if}
            </button>
            {#if error}<p>{error}</p>{/if}
            <button class="back" onclick={() => finish()}
              >{signout ? 'Cancel' : 'Continue as guest'} <ArrowRight size={15} /></button
            >
          {/if}
        </div>
      </div>
      <div class="chin"><b>ShaughVM</b><span></span><i></i></div>
    </div>
    <div class="base"></div>
    <div class="keyboard">
      {#each [13, 14, 13, 12, 6] as num}
        <div>
          {#each Array(num) as _, j}<i class:space={num === 6 && j === 3}></i>{/each}
        </div>
      {/each}
    </div>
  </div>
  <button class="skip" onclick={() => finish()}>{working ? 'Skip animation' : 'Close'} <X size={17} /></button
  >
  {#if !configured}<div class="caption">
      {signout ? 'Sign-out' : 'Sign-in'} preview • No account required
    </div>{/if}
</div>

<style>
  .scene {
    --deep: #08121c;
    --glow: #386c76;
    --sky: #e1b68e;
    --building: #102936;
    --window: #476361;
    --tube: #92f1cd;
    position: fixed;
    z-index: 60;
    inset: 0;
    overflow: hidden;
    display: grid;
    place-items: center;
    background: linear-gradient(var(--deep), var(--glow) 44%, var(--sky) 65%);
    color: var(--tube);
    text-align: center;
    isolation: isolate;
    animation: fade 0.3s both;
  }
  :global(.dos) .scene {
    --deep: #08094e;
    --glow: #5939ae;
    --sky: #fe9565;
    --building: #17165a;
    --window: #7754bb;
    --tube: #86ff9d;
  }
  .stars {
    position: absolute;
    inset: -10%;
    background-image:
      radial-gradient(#fffc 1px, transparent 1.4px), radial-gradient(#fff8 1px, transparent 1.5px);
    background-size:
      97px 131px,
      183px 76px;
    background-position:
      15px 0,
      0 43px;
    mask-image: linear-gradient(black, transparent 60%);
    transform: translate(calc(var(--x) * -12px), calc(var(--y) * -10px));
  }
  .horizon {
    position: absolute;
    inset: 0 -4% 33%;
    transform: translate(calc(var(--x) * -29px), calc(var(--y) * -14px));
    animation: distance 1.45s ease-out;
    background: center bottom/cover url('/sunset.webp');
  }
  .sun {
    display: none;
    position: absolute;
    right: 15%;
    bottom: 15%;
    width: 16vw;
    aspect-ratio: 1;
    border-radius: 50%;
    background: linear-gradient(#ffdf87, #ff8159);
    mask-image:
      linear-gradient(black 40%, transparent 40%), repeating-linear-gradient(black 0 7%, transparent 7% 9%);
    filter: drop-shadow(0 0 22px #ffcb8c);
  }
  .buildings {
    position: absolute;
    width: 100%;
    height: 17%;
    bottom: 0;
    left: 0;
  }
  .desk {
    position: absolute;
    bottom: 0;
    left: 0;
    width: 100%;
    height: 34%;
    perspective: 25vh;
    background: var(--deep);
    overflow: hidden;
  }
  .desk div {
    position: absolute;
    inset: -100% -100%;
    background:
      repeating-linear-gradient(90deg, var(--glow) 0 2px, transparent 2px 100px),
      repeating-linear-gradient(var(--glow) 0 1px, transparent 1px 68px);
    transform: rotateX(68deg);
    opacity: 0.55;
  }
  .station {
    position: relative;
    width: min(92vw, 73vh, 650px);
    margin-top: -7vh;
    transform: translate(calc(var(--x) * 9px), calc(var(--y) * 6px));
    animation: approach 1.15s cubic-bezier(0.18, 0.82, 0.19, 1) both;
  }
  .bezel {
    padding: 5% 6% 0;
    background: #d8cead;
    border: 5px solid;
    border-color: #fff1ce #817764 #8a8068 #eee3c4;
    border-radius: 5% 5% 4% 4%;
    box-shadow:
      0 2vh #655e54,
      0 2.5vh 0 3px #171522,
      0 3vh 55px #09072099;
  }
  .glass {
    display: grid;
    place-items: center;
    height: clamp(315px, 46vh, 480px);
    border: 8px inset #978d76;
    border-radius: 7%/10%;
    background: radial-gradient(#15352b, #061814);
    box-shadow: inset 0 0 36px #010c09;
    overflow: hidden;
    position: relative;
  }
  .glass:after {
    content: '';
    position: absolute;
    inset: 0;
    background: repeating-linear-gradient(#13161219 0 2px, transparent 2px 4px);
    pointer-events: none;
  }
  .inner {
    width: 90%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: clamp(10px, 1.9vh, 20px);
    animation: on 0.55s 0.32s both;
  }
  h2 {
    margin: 0;
    font-size: clamp(20px, 3.2vh, 31px);
    color: var(--tube);
    letter-spacing: -0.04em;
  }
  :global(.dos) h2 {
    font-size: clamp(24px, 5vh, 44px);
    letter-spacing: 0;
  }
  p {
    font-size: clamp(15px, 2vh, 18px);
    max-width: 29ch;
    line-height: 1.35;
    color: #c7e6d5;
    margin: 0;
  }
  :global(.dos) p {
    font-size: 22px;
    line-height: 1;
  }
  .prompt-mark {
    font: bold 35px/1 monospace;
    text-shadow: 0 0 19px var(--tube);
  }
  .go,
  .back,
  .skip {
    display: inline-flex;
    gap: 10px;
    justify-content: center;
    align-items: center;
  }
  .go {
    color: #081e17;
    background: var(--tube);
    padding: 12px 20px;
    font-weight: 600;
    border-radius: 5px;
  }
  :global(.dos) .go {
    border-radius: 0;
    font-weight: 400;
  }
  .go:hover {
    background: #eaf9df;
  }
  .back {
    color: var(--tube);
    font-size: 0.96em;
  }
  .back:hover {
    text-decoration: underline;
  }
  .chin {
    height: clamp(49px, 8.5vh, 88px);
    display: flex;
    align-items: center;
    gap: 5%;
    color: #59524a;
    font-family: monospace;
    letter-spacing: -1px;
  }
  .chin span {
    margin-left: auto;
    width: 33%;
    height: 6px;
    background: #2d2925;
    box-shadow: 0 2px #fff4d8;
  }
  .chin i {
    width: 12px;
    height: 8px;
    background: var(--tube);
    box-shadow:
      0 0 10px #6ee399,
      0 0 0 3px #7d745b;
  }
  .base {
    height: 4vh;
    width: 74%;
    margin: auto;
    background: linear-gradient(#655a48, #a19985);
    box-shadow: 0 3px #201a24;
  }
  .keyboard {
    display: flex;
    flex-direction: column;
    gap: 4%;
    padding: 1.35%;
    height: 12vh;
    width: 93%;
    margin: 0 auto -4vh;
    background: #b8af98;
    transform: perspective(60vh) rotateX(46deg);
    border-radius: 8px;
    box-shadow:
      0 10px #80786b,
      0 22px 10px #03041688;
  }
  .keyboard div {
    display: flex;
    gap: 1%;
    flex: 1;
  }
  .keyboard i {
    flex: 1;
    background: #e0dabe;
    border: 1px outset #faf7d7;
    box-shadow: 0 3px #857d6d;
    border-radius: 2px;
  }
  .keyboard .space {
    flex: 5;
  }
  .skip,
  .caption {
    position: absolute;
    font:
      500 14px 'Inter Variable',
      sans-serif;
    color: #faf9ff;
    text-shadow: 0 1px 6px #000;
  }
  .skip {
    top: 4%;
    right: 3%;
    padding: 10px;
  }
  .caption {
    bottom: 2.5%;
    background: #0c0c23da;
    padding: 7px 13px;
    border-radius: 4px;
  }
  .loading {
    width: 60%;
    height: 12px;
    background: repeating-linear-gradient(90deg, var(--tube) 0 13px, transparent 13px 17px);
    animation: load 1s steps(14) both;
  }
  .depart .station {
    animation: enter 1.12s cubic-bezier(0.59, 0.01, 0.6, 1) both;
  }
  .signout.depart .station {
    animation: retreat 1.1s ease-in both;
  }
  .signout.depart .inner {
    animation: off 0.45s both;
  }
  .signout.depart .chin i {
    background: #342f23;
    box-shadow: none;
  }
  @keyframes load {
    from {
      clip-path: inset(0 100% 0 0);
    }
    to {
      clip-path: inset(0);
    }
  }
  @keyframes fade {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }
  @keyframes distance {
    from {
      scale: 0.9;
    }
    to {
      scale: 1;
    }
  }
  @keyframes approach {
    from {
      scale: 0.48;
      translate: 0 25%;
      opacity: 0;
    }
    to {
      scale: 1;
      translate: 0;
      opacity: 1;
    }
  }
  @keyframes enter {
    0% {
      scale: 1;
    }
    75% {
      opacity: 1;
    }
    100% {
      scale: 4.4;
      translate: 0 41%;
      opacity: 0;
    }
  }
  @keyframes retreat {
    from {
      scale: 1;
    }
    to {
      scale: 0.3;
      translate: 0 26%;
      opacity: 0;
    }
  }
  @keyframes on {
    from {
      transform: scale(0.01, 0.005);
    }
    45% {
      transform: scale(1, 0.01);
      background: var(--tube);
    }
    to {
      transform: scale(1);
    }
  }
  @keyframes off {
    to {
      transform: scale(1, 0.005);
      background: var(--tube);
    }
  }
  @media (max-width: 600px) {
    .station {
      width: 96vw;
    }
    .glass {
      height: 390px;
    }
    .bezel {
      padding: 4% 3% 0;
    }
    .keyboard {
      height: 9vh;
    }
    .horizon {
      background-position: 84% bottom;
    }
    .sun {
      width: 33vw;
      right: 8%;
      bottom: 66%;
    }
    .inner {
      width: 96%;
    }
    .go {
      padding: 11px 10px;
    }
  }
  @media (max-height: 540px) {
    .station {
      width: 500px;
      scale: 0.75;
    }
    .glass {
      height: 285px;
    }
    .keyboard,
    .base {
      display: none;
    }
    .caption {
      bottom: 2px;
      font-size: 12px;
    }
  }
</style>
