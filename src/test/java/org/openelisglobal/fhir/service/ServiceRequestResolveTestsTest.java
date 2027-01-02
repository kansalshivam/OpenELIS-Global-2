package org.openelisglobal.fhir.service;

import static org.junit.Assert.assertEquals;
import static org.mockito.Mockito.when;

import java.util.List;
import org.hl7.fhir.r4.model.CodeableConcept;
import org.hl7.fhir.r4.model.Coding;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.MockitoJUnitRunner;
import org.openelisglobal.test.service.TestService;

/**
 * An incoming order names its test by LOINC code, by a coding's display or,
 * when no coding has a display, by the concept's text.
 */
@RunWith(MockitoJUnitRunner.Silent.class)
public class ServiceRequestResolveTestsTest {

    private static final String LOINC = "http://loinc.org";

    @Mock
    private TestService testService;
    @InjectMocks
    private ServiceRequestTransformServiceImpl service;

    @Before
    public void aTestWithoutALoincCode() {
        when(testService.getTestsByName("HCT")).thenReturn(List.of(test("1", "Y"), test("2", "N")));
        when(testService.getTestsByName("Hematocrit")).thenReturn(List.of(test("3", "Y")));
    }

    @Test
    public void theTextNamesTheTestWhenNoCodingHasADisplay() {
        CodeableConcept code = new CodeableConcept().setText("HCT").addCoding(new Coding(LOINC, "4544-3", null));

        assertEquals(List.of("1"), ids(code));
    }

    @Test
    public void aDisplayIsUsedBeforeTheText() {
        CodeableConcept code = new CodeableConcept().setText("HCT")
                .addCoding(new Coding(LOINC, "4544-3", "Hematocrit"));

        assertEquals(List.of("3"), ids(code));
    }

    private List<String> ids(CodeableConcept code) {
        return service.resolveTestsFromCodeableConcept(code).stream()
                .map(org.openelisglobal.test.valueholder.Test::getId).toList();
    }

    private static org.openelisglobal.test.valueholder.Test test(String id, String active) {
        org.openelisglobal.test.valueholder.Test test = new org.openelisglobal.test.valueholder.Test();
        test.setId(id);
        test.setIsActive(active);
        return test;
    }
}
