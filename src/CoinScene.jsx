import React, { useLayoutEffect, useRef } from 'react'
import gentleman from './assets/donations/gentleman-look-right-down.svg?raw'
import stick from './assets/donations/stick.svg?raw'
import coin from './assets/donations/only-coin.svg?raw'

function artwork(source) {
  const svg = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement
  return document.importNode(svg, true)
}

export default function CoinScene() {
  const stage = useRef(null)

  useLayoutEffect(() => {
    const layer = stage.current
    const qr = layer.parentElement.querySelector('.upi-code')
    const man = artwork(gentleman)
    const post = artwork(stick)
    const rupee = artwork(coin)
    const disk = document.createElement('span')
    disk.className = 'upi-coin'
    disk.append(rupee)
    layer.replaceChildren(man, post, disk)
    const box = man.viewBox.baseVal
    const anchor = man.querySelector('#alignment-anchor')?.getBBox() ?? box
    man.style.bottom = `${100 * (anchor.y + anchor.height - box.y - box.height) / box.height}%`
    man.style.left = `calc(4% - ${(anchor.x - box.x) / box.height} * var(--scene-height))`

    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let frame
    let radius, start, impact, center, landing
    function measure() {
      // SVG elements lack the HTML offset metrics. Measure in stage coordinates.
      const stageBox = layer.getBoundingClientRect()
      const postBox = post.getBoundingClientRect()
      center = stageBox.width / 2
      radius = parseFloat(getComputedStyle(disk).width) / 2
      start = man.getBoundingClientRect().right - stageBox.left + radius
      impact = postBox.left - stageBox.left + postBox.width * .42 - radius
      landing = qr.offsetTop + qr.offsetHeight / 2
    }
    const observer = new ResizeObserver(measure)
    observer.observe(layer.parentElement)
    observer.observe(qr)
    measure()

    man.pauseAnimations()
    rupee.pauseAnimations()
    rupee.setCurrentTime(0)
    const began = performance.now()
    let falling = false
    function animate(now) {
      const time = Math.max(0, (now - began) / 1000)
      if (motion.matches || time >= 3.3) {
        man.setCurrentTime(3.3)
        disk.style.transform = `translateY(${landing}px)`
        disk.classList.add('landed')
        rupee.setCurrentTime(0)
        if (!motion.matches) rupee.unpauseAnimations()
        return
      }
      man.setCurrentTime(time)
      // The expression switches to looking down at 2s in the source SVG.
      if (time < 2) {
        const remaining = (2 - time) / .95
        const x = time < 1.05
          ? start + (impact - start) * (time / 1.05) ** 2
          : center + (impact - center) * remaining ** 2
        const degrees = 90 + (x - center) / radius * 180 / Math.PI
        disk.style.transform = `translate(${x - center}px, ${-radius}px) rotate(${degrees}deg)`
      } else {
        if (!falling) {
          falling = true
          rupee.unpauseAnimations()
        }
        const progress = (time - 2) / 1.3
        const y = (landing + radius) * progress ** 2 - radius
        disk.style.transform = `translateY(${y}px) rotate(90deg)`
      }
      frame = requestAnimationFrame(animate)
    }
    animate(began)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      layer.replaceChildren()
    }
  }, [])

  return <div className="upi-scene" ref={stage} aria-hidden="true" />
}
