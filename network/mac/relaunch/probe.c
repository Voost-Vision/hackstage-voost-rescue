// Exersăm același ceas și exportăm exact scriptul încărcat de Operator.
#include <assert.h>
#include <stdio.h>
#include "../Operator.m"

int main(void) {
    for (unsigned ble = 0; ble <= 1; ++ble) {
        VSTConsole desk = { .autoBLE = ble, .enroll = true };
        double now = 0;
        beginLoad(&desk, now);
        assert(desk.enroll);
        assert(nextStep(&desk, 14.999) == VSTRead);
        assert(nextStep(&desk, 15) == VSTTimeout);
        now = 15;
        const unsigned delays[] = {1, 2, 4, 8, 8, 8};
        for (unsigned i = 0; i < sizeof delays / sizeof delays[0]; i++) {
            assert(interrupted(&desk, now) == delays[i]);
            assert(!desk.enroll);
            // Al doilea semnal pentru aceeași cădere nu mută termenul.
            assert(interrupted(&desk, now + 0.1) == 0);
            initialized(&desk, now + 0.2);
            now += delays[i];
            assert(nextStep(&desk, now - 0.001) == VSTIdle);
            assert(nextStep(&desk, now) == VSTReload);
            beginLoad(&desk, now);
            assert(nextStep(&desk, now) == VSTRead);
            assert(wantsRadio(&desk) == ble);
            if (i > 1) {
                initialized(&desk, now);
                now += 9;
                initialized(&desk, now);
            }
        }
        now += 2;
        initialized(&desk, now);
        assert(nextStep(&desk, now + 60) == VSTRead);
        readingPage(&desk, now);
        assert(nextStep(&desk, now + 14.999) == VSTIdle);
        assert(nextStep(&desk, now + 15) == VSTTimeout);
        now += 15;
        desk.cancelled = true;
        assert(interrupted(&desk, now) == 1);
        beginLoad(&desk, now + 1);
        assert(nextStep(&desk, now + 1) == VSTRead);
        assert(!wantsRadio(&desk) && !desk.enroll);
        desk.cancelled = false;
        assert(wantsRadio(&desk) == ble);
        assert(interrupted(&desk, now + 1) == 2);
        desk.phase = VSTClosed;
        assert(!wantsRadio(&desk));
        assert(!interrupted(&desk, now));
        assert(nextStep(&desk, now + 60) == VSTIdle);
    }
    puts(observePage);
}
