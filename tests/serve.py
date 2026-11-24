# Static file server for the tests: like `python3 -m http.server`, but threaded with a long connection queue,
# so several headless browsers loading tiles at once are not turned away.
#   python3 tests/serve.py [port] [directory]      default: 8767, the project folder
import functools, http.server, os, sys
port = int(sys.argv[1]) if len(sys.argv) > 1 else 8767
root = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128
    daemon_threads = True
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
Server(('127.0.0.1', port), functools.partial(Quiet, directory=root)).serve_forever()
