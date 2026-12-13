#ifndef LAB_ECHO_H
#define LAB_ECHO_H

#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>

#define LAB_INPUT  "db714d71-4c12-4aa9-bcd1-60ce441a0de7"
#define LAB_OUTPUT "db714d72-4c12-4aa9-bcd1-60ce441a0de7"
enum { PART_BYTES = 16, PARTS = 4, VALUE_BYTES = 18, CAPACITY = 8 };

typedef struct {
    uint8_t header, part, packet[PARTS * PART_BYTES];
    char ref[17];
} Frame;

typedef struct {
    int node;
    const char *service;
    FILE *log;
    uint64_t start;
    char session[17];
    unsigned seq, count, head;
    bool registered, blocked, stopped;
    Frame partial, pending[CAPACITY];
} Echo;

// The radio adapter holds the sole subscription. Only its writes enter the parser.
typedef enum { OK, NOT_REGISTERED, INVALID_LENGTH, INVALID_VALUE, FULL } Reply;
typedef bool (*Update)(void *context, const uint8_t value[VALUE_BYTES]);

bool echo_start(Echo *e, const char *mode, FILE *log, uint64_t session);
void echo_event(Echo *e, const char *side, const char *event, const char *code);
void echo_abort_partial(Echo *e);
Reply echo_write(Echo *e, const uint8_t *value, size_t length);
void echo_pump(Echo *e, Update update, void *context);
void echo_ready(Echo *e);
void echo_stop(Echo *e, const char *reason);

#endif
