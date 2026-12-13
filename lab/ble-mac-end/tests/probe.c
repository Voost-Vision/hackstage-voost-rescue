// Feed individual writes to the actual parser and simulate updateValue's return value.
#include "echo.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static int allowance = -1;

static bool offer(void *context, const uint8_t value[VALUE_BYTES]) {
    (void)context;
    if (allowance == 0) return false;
    if (allowance > 0) allowance--;
    printf("value ");
    for (unsigned i = 0; i < VALUE_BYTES; i++) printf("%02x", value[i]);
    puts("");
    return true;
}

int main(int argc, char **argv) {
    Echo e;
    if (argc != 2 || !echo_start(&e, argv[1], stderr, 123)) return 2;
    printf("service %s\n", e.service);
    printf("characteristics %s %s\n", LAB_INPUT, LAB_OUTPUT);
    fflush(stdout);
    echo_event(&e, "app", "route", e.node == 2 ? "path_2" : "path_3");
    char line[256];
    while (fgets(line, sizeof line, stdin)) {
        if (!strncmp(line, "limit ", 6)) allowance = atoi(line + 6);
        else if (!strcmp(line, "ready\n")) echo_ready(&e);
        else if (!strcmp(line, "stop\n")) echo_stop(&e, "timeout");
        else {
            uint8_t data[128];
            size_t n = strcspn(line, "\n");
            if (n % 2) return 2;
            for (size_t i = 0; i < n/2; i++) {
                if (sscanf(line + i*2, "%2hhx", &data[i]) != 1) return 2;
            }
            printf("att %d\n", echo_write(&e, data, n/2));
        }
        echo_pump(&e, offer, NULL);
        puts("done");
        fflush(stdout);
    }
    echo_stop(&e, "manual");
    return ferror(stderr) ? 1 : 0;
}
