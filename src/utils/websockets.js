import { decode as msgpackDecoder } from '@msgpack/msgpack'
import * as R from 'ramda'

import postToParent from './PostToParent'

class socket {
  connect(token, onMessage, wsPath, wsEncoding) {
    return new Promise((resolve) => {
      const ancestorOrigin =
        window.location.ancestorOrigins &&
        window.location.ancestorOrigins.length > 0
          ? window.location.ancestorOrigins[0]
          : window.location.origin
      var connectUrl = R.replace('http', 'ws', ancestorOrigin)
      // Set ws path to /ws/ if not provided
      if (wsPath === undefined) {
        wsPath = '/ws/'
      }
      // get the decoder based on the encoding
      if (wsEncoding === undefined || wsEncoding === 'json') {
        this.decoder = JSON.parse
      } else if (wsEncoding === 'msgpack') {
        this.decoder = msgpackDecoder
      } else {
        console.error('Invalid encoding provided')
      }
      this.ws = new WebSocket(`${connectUrl}${wsPath}`, [`Token.${token}`])
      this.ws.binaryType = 'arraybuffer'

      this.ws.onopen = () => {
        console.log('App Socket Connection Established!')
        postToParent({ event: 'ws_status', status: 'connected' })
        resolve('Connection established')
      }

      let pendingMessage = Promise.resolve()
      this.ws.onmessage = (e) => {
        // Listener to take in messages from the websocket consumer
        // parse the sent message and forward it to the onMessage callback
        if (e.data instanceof Blob) {
          // Fallback if a Blob is delivered: serialize decoding so frames
          // cannot overtake each other and arrive out of order.
          pendingMessage = pendingMessage
            .then(() => e.data.arrayBuffer())
            .then((buffer) => onMessage(this.decoder(buffer)))
            // A failed frame must not poison the chain for later frames
            .catch((err) => console.error('Failed to process message', err))
          return pendingMessage
        }
        // Decode and forward the data synchronously to preserve frame order
        onMessage(this.decoder(e.data))
      }

      this.ws.onclose = (e) => {
        if (e.code === 4401) {
          postToParent({
            event: 'ws_status',
            status: 'unauthorized',
            redirect: '/cave/auth/login/',
          })
        } else {
          postToParent({ event: 'ws_status', status: 'disconnected' })
        }
        console.log(
          'App Socket disconnected. Attempting to reconnect in 1 second...'
        )
        console.log(e)
        setTimeout(() => {
          this.connect(token, onMessage, wsPath, wsEncoding)
        }, 1000)
      }

      this.ws.onerror = (err) => {
        console.error(
          'App Socket encountered an error: ',
          err.message,
          'Closing...'
        )
        this.ws.close()
      }
    })
  }

  send(data) {
    this.ws.send(JSON.stringify(data))
  }
}

const socketInstance = new socket()

export { socket }
export default socketInstance
