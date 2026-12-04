import { useCallback, useEffect, useRef, useState } from 'react'

export const MAX_VOICE_SECONDS = 300

export type VoiceClip = { blob: Blob; seconds: number }

function micError(e: unknown): Error {
  const name = e instanceof DOMException ? e.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return new Error('No hay permiso para usar el micrófono. Revisa los permisos de Windows.')
  if (name === 'NotFoundError' || name === 'OverconstrainedError')
    return new Error('No se encontró ningún micrófono.')
  return new Error('No se pudo iniciar la grabación.')
}

// Graba audio del microfono con MediaRecorder
export function useVoiceRecorder() {
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const startedRef = useRef(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined)
  const resolveRef = useRef<((clip: VoiceClip | null) => void) | null>(null)

  const release = useCallback(() => {
    clearInterval(timerRef.current)
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    recorderRef.current = null
    setRecording(false)
  }, [])

  const start = useCallback(async () => {
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (e) {
      throw micError(e)
    }
    streamRef.current = stream
    chunksRef.current = []
    const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : undefined
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
    rec.ondataavailable = (ev) => ev.data.size > 0 && chunksRef.current.push(ev.data)
    rec.onstop = () => {
      const secs = Math.max(1, Math.round((Date.now() - startedRef.current) / 1000))
      const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' })
      release()
      resolveRef.current?.(chunksRef.current.length ? { blob, seconds: secs } : null)
      resolveRef.current = null
    }
    recorderRef.current = rec
    startedRef.current = Date.now()
    rec.start()
    setSeconds(0)
    setRecording(true)
    timerRef.current = setInterval(
      () => setSeconds(Math.round((Date.now() - startedRef.current) / 1000)),
      250,
    )
  }, [release])

  // Termina y devuelve el audio
  const stop = useCallback(
    () =>
      new Promise<VoiceClip | null>((resolve) => {
        const rec = recorderRef.current
        if (!rec || rec.state === 'inactive') return resolve(null)
        resolveRef.current = resolve
        rec.stop()
      }),
    [],
  )

  // Termina y descarta
  const cancel = useCallback(() => {
    const rec = recorderRef.current
    resolveRef.current = null
    chunksRef.current = []
    if (rec && rec.state !== 'inactive') {
      rec.onstop = null
      rec.stop()
    }
    release()
  }, [release])

  // Al salir de la pantalla se suelta el microfono
  useEffect(() => cancel, [cancel])

  return { recording, seconds, start, stop, cancel }
}
