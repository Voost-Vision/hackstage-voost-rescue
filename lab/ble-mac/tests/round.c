// Test-only pipe to the JVM's in-memory Android GATT. The app never links this file.
#include "../Hop.h"
#include <assert.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(int argc, char **argv) {
    assert(argc == 4);
    int pick = atoi(argv[1]), delivered = atoi(argv[2]), link = atoi(argv[3]);
    Hop h;
    hop_reset(&h, pick, 2000);
    hop_ready(&h, link);
    for (int ms = link; ms < 2000; ms += 20) {
        int message = hop_next(&h, ms);
        if (message >= 0) {
            uint8_t fixture[64];
            memset(fixture, 'A', 62);
            fixture[0] += message;
            fixture[62] = fixture[63] = '=';
            assert(hop_queue(&h, message, fixture, sizeof fixture, ms));
        }
        uint8_t part[18];
        if (!hop_write(&h, part)) continue;
        assert(fwrite(part, 1, sizeof part, stdout) == sizeof part);
        assert(fflush(stdout) == 0);
        int notifications = getchar();
        assert(notifications >= 0 && notifications <= 4);
        assert(hop_written(&h));
        for (int i = 0; i < notifications; ++i) {
            assert(fread(part, 1, sizeof part, stdin) == sizeof part);
            hop_notification(&h, part, sizeof part, ms + 10);
        }
    }
    assert(h.returned == delivered / 4 && h.rejected == 0 && h.duplicates == 0);
    for (int i = 0; i < 4; ++i) assert((hop_arrived(&h, i) >= 0) == (i < delivered / 4));
    assert((hop_sent(&h, 4 + pick) >= 0) == (delivered >= 16));
    assert(hop_arrived(&h, 5 - pick) == -1 && hop_sent(&h, 5 - pick) == -1);
    assert((hop_arrived(&h, 4 + pick) >= 0) == (delivered == 20));
    assert(hop_complete(&h) == (delivered == 20));
}
