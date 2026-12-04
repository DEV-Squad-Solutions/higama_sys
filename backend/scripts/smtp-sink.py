"""Dev only: a tiny SMTP server that prints every message it receives (no auth, no TLS). python3 scripts/smtp-sink.py 2525"""
import socketserver, sys
class H(socketserver.StreamRequestHandler):
    def handle(self):
        w = lambda s: self.wfile.write((s + "\r\n").encode())
        w("220 sink ready"); data = False; buf = []
        for raw in self.rfile:
            l = raw.decode("utf8", "replace").rstrip("\r\n")
            if data:
                if l == ".": data = False; print("--- MESSAGE ---\n" + "\n".join(buf) + "\n--- END ---", flush=True); buf = []; w("250 ok")
                else: buf.append(l)
                continue
            u = l.upper()
            if u.startswith("EHLO"): w("250-sink"); w("250 AUTH PLAIN LOGIN")
            elif u.startswith("AUTH"): w("235 ok")
            elif u.startswith("DATA"): data = True; w("354 go")
            elif u.startswith("QUIT"): w("221 bye"); return
            else: w("250 ok")
socketserver.ThreadingTCPServer.allow_reuse_address = True
socketserver.ThreadingTCPServer(("127.0.0.1", int(sys.argv[1]) if len(sys.argv) > 1 else 2525), H).serve_forever()
